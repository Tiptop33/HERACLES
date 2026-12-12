import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { empreinte, fabriquerJeton } from "@/lib/invitation";
import { envoyerCourriel } from "@/lib/courriel";
import {
  InvitationAccompagnants,
  LIBELLE_ROLE_ACCOMPAGNANTS,
  libelleDepartement,
} from "@/lib/accompagnants";

/**
 * Inviter un frère dans la commission ACCOMPAGNANTS.
 *
 * Même ordre que partout : la session, puis le droit (refait en base par
 * `accompagnants_inviter`, qui refuse quoi qu'il arrive), puis seulement la
 * clé service_role. Rien ne touche aux données d'EMPLOI.
 *
 *   * le frère n'a pas de compte : Supabase crée le compte et envoie le lien,
 *     qui mène à /invitation-accompagnants/<jeton> ; le compte n'ouvre que
 *     cette commission ;
 *   * il a déjà un compte HERACLES : il entre tout de suite, et un courriel
 *     le prévient ; il se connecte comme d'habitude.
 */
export async function POST(requete: Request) {
  try {
    return await traiter(requete);
  } catch (souci) {
    console.error("[accompagnants/invitations] échec inattendu", souci);
    return NextResponse.json(
      {
        erreur:
          "Le service est momentanément indisponible. Réessayez dans un instant.",
      },
      { status: 503 },
    );
  }
}

async function traiter(requete: Request) {
  const brut = await requete.json().catch(() => null);
  const lu = InvitationAccompagnants.safeParse(brut);
  if (!lu.success) {
    const souci = lu.error.issues[0];
    return NextResponse.json(
      {
        erreur: souci?.message ?? "Formulaire invalide.",
        champ: typeof souci?.path?.[0] === "string" ? souci.path[0] : null,
      },
      { status: 400 },
    );
  }
  const { prenom, nom, email, role } = lu.data;
  const departement =
    role === "responsable" ? null : (lu.data.departement ?? null);

  // 1. La session.
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ erreur: "Session expirée." }, { status: 401 });

  // 2. et 3. Le droit est contrôlé par la fonction, appelée avec la clé
  // service_role mais au nom de la personne connectée, et elle seule.
  const jeton = fabriquerJeton();
  const admin = supabaseAdmin();
  const { data, error: souci } = await admin
    .rpc("accompagnants_inviter", {
      emetteur: user.id,
      adresse: email,
      prenom_donne: prenom,
      nom_donne: nom,
      role_vise: role,
      dep: departement,
      empreinte: empreinte(jeton),
    })
    .single<{ invitation_id: string; compte: string | null }>();

  if (souci || !data) {
    if (souci?.code === "42501") {
      return NextResponse.json(
        {
          erreur:
            "Vous ne pouvez pas inviter avec ce rôle dans ce département.",
        },
        { status: 403 },
      );
    }
    return NextResponse.json(
      { erreur: "L'invitation n'a pas pu être émise." },
      { status: 400 },
    );
  }

  const racine = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const quoi = `${LIBELLE_ROLE_ACCOMPAGNANTS[role]} — ${libelleDepartement(departement)}`;

  // Déjà un compte : il est entré. Un courriel le prévient, sans rien dire du
  // candidat ni de la situation de quiconque.
  if (data.compte) {
    const envoi = await envoyerCourriel({
      a: email,
      sujet: "Accès à la commission Accompagnants",
      texte: `Bonjour ${prenom},\n\nVous avez désormais accès à la commission Accompagnants d'HERACLES (${quoi}).\n\nConnectez-vous comme d'habitude : ${racine}/connexion`,
      lienNomme: { url: `${racine}/connexion`, libelle: "Se connecter" },
    });
    return NextResponse.json({
      ok: true,
      dejaInscrit: true,
      message: envoi.envoye
        ? `${prenom} ${nom} avait déjà un compte : il a maintenant accès à la commission, et en est prévenu par courriel.`
        : `${prenom} ${nom} avait déjà un compte : il a maintenant accès à la commission. Le courriel de prévenance n'a pas pu partir, prévenez-le.`,
    });
  }

  // Pas de compte : Supabase le crée et envoie le lien d'invitation.
  const { error: souciEnvoi } = await admin.auth.admin.inviteUserByEmail(
    email,
    {
      redirectTo: `${racine}/invitation-accompagnants/${jeton}`,
      data: { prenom, nom },
    },
  );
  if (souciEnvoi) {
    // Personne ne recevrait ce lien : on le révoque.
    await admin.rpc("accompagnants_refuser_invitation", {
      empreinte: empreinte(jeton),
    });
    return NextResponse.json(
      { erreur: "Le courriel d'invitation n'a pas pu partir." },
      { status: 502 },
    );
  }

  // Le lien ne revient jamais au navigateur : il n'existe que dans la boîte du frère invité.
  return NextResponse.json({
    ok: true,
    dejaInscrit: false,
    message: `Invitation envoyée à ${prenom} ${nom} (${email}). Le lien est valable 7 jours.`,
  });
}
