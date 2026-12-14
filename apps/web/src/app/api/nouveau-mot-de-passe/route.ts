import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { z } from 'zod';
import { supabaseServer } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { monAccueil } from '@/lib/commissions-serveur';
import { jetonPlausible, premiereFaute, refusDeGoTrue } from '@/lib/motdepasse';
import { jeMeConnecte } from '@/lib/presence';
import { lireCorps, origine, retourAvecCode, vientDUnFormulaire } from '@/lib/formulaire';

const Formulaire = z.object({
  motDePasse: z.string().min(1),
  confirmation: z.string().min(1),
  // Le jeton du lien « Mot de passe oublié ». Absent quand la session est déjà
  // ouverte — un ancien lien passé par `/auth/callback`.
  jeton: z.string().optional(),
});

const PAGE = '/nouveau-mot-de-passe';

const EXPIRE = "Ce lien n'est plus valable. Demandez-en un nouveau.";
const INDISPONIBLE = 'Le service est momentanément indisponible. Réessayez dans un instant.';

/**
 * Ce que la route sait du lien, partagé avec le filet d'exception : même une
 * panne doit renvoyer la page avec son jeton tant qu'il n'a pas servi, sans
 * quoi elle ne saurait plus pour qui afficher le formulaire.
 */
type Lien = { jeton: string | null; consomme: boolean };

/**
 * Une route qui lève renvoie une page d'erreur en HTML. Le navigateur, qui
 * attendait du JSON, n'y comprend rien et annonce « la connexion au serveur a
 * échoué » — un message qui désigne le réseau alors que la panne est dans la
 * configuration du serveur. On rend donc toute exception lisible.
 */
export async function POST(requete: Request) {
  const lien: Lien = { jeton: null, consomme: false };
  try {
    return await traiter(requete, lien);
  } catch (souci) {
    console.error('[nouveau-mot-de-passe] échec inattendu', souci);
    if (vientDUnFormulaire(requete)) {
      return retourAvecCode(requete, PAGE, {
        erreur: 'indisponible',
        jeton: lien.consomme ? null : lien.jeton,
      });
    }
    return NextResponse.json({ erreur: INDISPONIBLE, jetonConsomme: lien.consomme }, { status: 503 });
  }
}

async function traiter(requete: Request, lien: Lien) {
  const natif = vientDUnFormulaire(requete);
  const brut = await lireCorps(requete);

  // Lu avant tout le reste : un formulaire incomplet doit, lui aussi, rendre
  // la page avec son jeton.
  const jetonBrut = brut?.jeton;
  const jetonFourni = typeof jetonBrut === 'string' && jetonBrut !== '';
  lien.jeton = jetonPlausible(jetonBrut) ? jetonBrut : null;

  const refuser = (code: string, champ: string | null, message: string, statut = 400) => {
    if (natif) {
      // Tant qu'il n'a pas servi, le jeton repart avec la page. Une fois
      // consommé, c'est la session qu'il a ouverte qui prend le relais.
      return retourAvecCode(requete, PAGE, { erreur: code, jeton: lien.consomme ? null : lien.jeton });
    }
    return NextResponse.json({ erreur: message, champ, jetonConsomme: lien.consomme }, { status: statut });
  };

  const lu = Formulaire.safeParse(brut);
  if (!lu.success) {
    return refuser('formulaire', 'motDePasse', 'Formulaire incomplet.');
  }

  const { motDePasse, confirmation } = lu.data;
  const supabase = await supabaseServer();

  // 1. Pour qui ? Le jeton du lien, s'il y en a un — il prime sur une session
  //    déjà ouverte dans ce navigateur, qui peut être celle de quelqu'un
  //    d'autre sur un poste partagé. Sinon, la session ouverte par un ancien
  //    lien ; sans elle, il n'y a personne dont changer le mot de passe.
  let user: User | null = null;
  if (jetonFourni) {
    if (!lien.jeton) return refuser('expire', null, EXPIRE, 401);
  } else {
    const { data } = await supabase.auth.getUser();
    user = data.user;
    if (!user) return refuser('expire', null, EXPIRE, 401);
  }

  // 2. Les mêmes règles que celles affichées — un contrôle fait dans le
  //    navigateur renseigne, il ne protège pas. Avant le jeton : il ne sert
  //    qu'une fois, et une faute de frappe ne doit pas le coûter.
  const faute = premiereFaute(motDePasse);
  if (faute) return refuser('regles', 'motDePasse', faute);
  if (motDePasse !== confirmation) {
    return refuser('confirmation', 'confirmation', 'Les deux mots de passe diffèrent.');
  }

  // 3. Le jeton, maintenant. `verifyOtp` ouvre la session de son titulaire et
  //    en pose les cookies sur cette réponse.
  if (lien.jeton) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: lien.jeton, type: 'recovery' });
    if (error && (!error.status || error.status >= 500)) {
      // GoTrue injoignable : le jeton n'a pas servi, il vaut encore.
      return refuser('indisponible', null, INDISPONIBLE, 503);
    }
    if (error || !data.user) return refuser('expire', null, EXPIRE, 401);
    user = data.user;
    lien.consomme = true;
  }
  if (!user) return refuser('expire', null, EXPIRE, 401);

  // 4. Identité établie, règles tenues : alors seulement la clé service_role,
  //    seule à pouvoir consulter les empreintes des anciens mots de passe.
  const admin = supabaseAdmin();
  const { data: dejaVu, error: souciControle } = await admin.rpc('mot_de_passe_deja_utilise', {
    compte: user.id,
    clair: motDePasse,
  });

  // Si le contrôle lui-même échoue, on refuse. Laisser passer parce qu'on n'a
  // pas pu vérifier reviendrait à n'avoir aucune règle le jour où la base
  // bronche — c'est exactement quand elle doit tenir.
  if (souciControle) {
    return refuser(
      'echec',
      null,
      "Le mot de passe n'a pas pu être vérifié. Réessayez dans un instant.",
      503,
    );
  }

  if (dejaVu) {
    return refuser(
      'reutilise',
      'motDePasse',
      'Ce mot de passe est l’un des trois derniers que vous avez utilisés.',
    );
  }

  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  if (error) {
    const code = refusDeGoTrue(error.code);
    if (code === 'reutilise') {
      return refuser(code, 'motDePasse', 'Ce mot de passe est l’un des trois derniers que vous avez utilisés.');
    }
    if (code === 'regles') {
      return refuser(code, 'motDePasse', 'Le mot de passe ne suit pas les règles ci-dessous.');
    }
    console.error('[nouveau-mot-de-passe] GoTrue a refusé', error.status, error.code);
    return refuser('echec', 'motDePasse', "L'enregistrement a échoué. Réessayez.");
  }

  // Retenu seulement après coup : mémoriser un mot de passe que Supabase aurait
  // refusé rendrait la règle fausse.
  await admin.rpc('retenir_mot_de_passe', { compte: user.id, clair: motDePasse });

  // Le lien vient d'ouvrir la session : « qui est là » doit le voir, comme
  // pour toute entrée (`/auth/callback`, `/api/connexion`).
  if (lien.consomme) await jeMeConnecte();

  const { data: profil } = await supabase.from('profil').select('role').single();
  const accueil = await monAccueil(profil?.role);

  if (natif) return NextResponse.redirect(new URL(accueil, origine(requete)), 303);
  return NextResponse.json({ ok: true, redirection: accueil });
}
