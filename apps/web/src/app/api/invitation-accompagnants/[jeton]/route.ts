import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServer } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { empreinte } from '@/lib/invitation';
import { lireInvitationAccompagnants } from '@/lib/accompagnants-serveur';
import { premiereFaute } from '@/lib/motdepasse';
import { jeMeConnecte } from '@/lib/presence';
import { monAccueil } from '@/lib/commissions-serveur';
import { telephoneFacultatif } from '@/lib/parrainage';

const Reponse = z.discriminatedUnion('reponse', [
  z.object({ reponse: z.literal('refuser') }),
  z.object({
    reponse: z.literal('accepter'),
    prenom: z.string().trim().min(1, 'Le prénom est requis.').max(80),
    nom: z.string().trim().min(1, 'Le nom est requis.').max(80),
    // Le frère donne lui-même son téléphone (demande de Ludo, 14 décembre
    // 2026) : la fenêtre d'invitation ne le demande plus.
    telephone: telephoneFacultatif(40).refine((v) => v !== undefined, { message: 'Le téléphone est requis.' }),
    motDePasse: z.string().min(1),
  }),
]);

/**
 * Répondre à une invitation dans la commission ACCOMPAGNANTS. Même chemin que
 * l'invitation d'EMPLOI (`/api/invitations/[jeton]`) : c'est le jeton qui
 * identifie, et le compte visé est celui que porte l'invitation, jamais celui
 * que demanderait le navigateur.
 */
export async function POST(requete: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;

  const lu = Reponse.safeParse(await requete.json().catch(() => null));
  if (!lu.success) {
    const souci = lu.error.issues[0];
    return NextResponse.json(
      {
        erreur: souci?.message ?? 'Formulaire invalide.',
        champ: typeof souci?.path?.[0] === 'string' ? souci.path[0] : null,
      },
      { status: 400 },
    );
  }

  const invitation = await lireInvitationAccompagnants(jeton);
  if (!invitation || !invitation.valable) {
    return NextResponse.json({ erreur: "Cette invitation n'est plus valable." }, { status: 410 });
  }

  const admin = supabaseAdmin();

  if (lu.data.reponse === 'refuser') {
    await admin.rpc('accompagnants_refuser_invitation', {
      empreinte: empreinte(jeton),
    });
    return NextResponse.json({ ok: true, redirection: '/connexion' });
  }

  const faute = premiereFaute(lu.data.motDePasse);
  if (faute) return NextResponse.json({ erreur: faute, champ: 'motDePasse' }, { status: 400 });

  const { data: compte } = await admin.rpc('compte_par_email', {
    adresse: invitation.email,
  });
  if (!compte) {
    return NextResponse.json({ erreur: 'Le compte lié à cette invitation est introuvable.' }, { status: 409 });
  }

  const { error: souciMotDePasse } = await admin.auth.admin.updateUserById(compte as string, {
    password: lu.data.motDePasse,
    email_confirm: true,
  });
  if (souciMotDePasse) {
    return NextResponse.json(
      {
        erreur: "Le mot de passe n'a pas pu être enregistré.",
        champ: 'motDePasse',
      },
      { status: 400 },
    );
  }

  const { error: souci } = await admin.rpc('accompagnants_accepter_invitation', {
    empreinte: empreinte(jeton),
    compte,
    prenom_donne: lu.data.prenom,
    nom_donne: lu.data.nom,
  });
  if (souci) {
    return NextResponse.json({ erreur: 'Cette invitation ne correspond pas à ce compte.' }, { status: 403 });
  }

  // Le numéro qu'il vient de taper est le sien : il prime sur celui qu'aurait
  // porté une ancienne invitation. Seule sa propre fiche est touchée.
  const { error: souciTelephone } = await admin
    .from('profil')
    .update({ telephone: lu.data.telephone })
    .eq('id', compte as string);
  if (souciTelephone) console.error('[invitation-accompagnants] téléphone non enregistré');

  await admin.rpc('retenir_mot_de_passe', {
    compte,
    clair: lu.data.motDePasse,
  });

  const supabase = await supabaseServer();
  await supabase.auth.signInWithPassword({
    email: invitation.email,
    password: lu.data.motDePasse,
  });
  await jeMeConnecte();

  // Le rôle d'EMPLOI du compte (`chercheur` pour un compte né ici) et ses
  // commissions décident de l'arrivée : ACCOMPAGNANTS, s'il n'a qu'elle.
  const { data: profil } = await supabase.from('profil').select('role').maybeSingle();
  return NextResponse.json({
    ok: true,
    redirection: await monAccueil(profil?.role),
    // Un frère (tout rôle sauf candidat) pose ensuite sa photo, s'il le veut.
    photo: invitation.role !== 'candidat',
    moi: compte,
  });
}
