import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import { courrielConfigure } from '@/lib/courriel';
import { envoyerParGoTrue, envoyerUnLienDeReinitialisation } from '@/lib/motdepasse-serveur';
import { lireCorps, origine, retourAvecCode, vientDUnFormulaire } from '@/lib/formulaire';

const Formulaire = z.object({
  email: z.email("L'adresse e-mail n'est pas valide.").max(320),
});

export async function POST(requete: Request) {
  const natif = vientDUnFormulaire(requete);
  const brut = await lireCorps(requete);
  const lu = Formulaire.safeParse(brut);

  if (!lu.success) {
    if (natif) return retourAvecCode(requete, '/mot-de-passe-oublie', { erreur: 'formulaire' });
    return NextResponse.json({ erreur: "L'adresse e-mail n'est pas valide." }, { status: 400 });
  }

  const adresse = lu.data.email;
  const racine = origine(requete);

  if (courrielConfigure()) {
    // Le lien conduit droit à l'écran « Choisissez un mot de passe », et
    // s'ouvre sur n'importe quel appareil (`lib/motdepasse-serveur.ts`). Il se
    // fabrique après la réponse : sa durée ne doit pas dire si l'adresse a un
    // compte.
    after(async () => {
      try {
        await envoyerUnLienDeReinitialisation(adresse, racine);
      } catch (souci) {
        console.error('[mot-de-passe-oublie] échec inattendu', (souci as Error).name);
      }
    });
  } else {
    await envoyerParGoTrue(adresse, racine);
  }

  // La réponse est la même que l'adresse soit inscrite ou non. Répondre
  // « adresse inconnue » transformerait ce formulaire en annuaire des comptes.
  if (natif) return retourAvecCode(requete, '/mot-de-passe-oublie', { envoye: '1' });

  return NextResponse.json({ ok: true });
}
