import { describe, expect, it } from 'vitest';
import {
  compteNonLus,
  EcrireAuChat,
  fusionner,
  horodatage,
  initialesDeLAuteur,
  libelleNonLus,
  lireApres,
  LONGUEUR_MAX,
  nomDeLAuteur,
  pastilleNonLus,
  PLAFOND_NON_LUS,
  SignalerLaLecture,
  type MessageDuChat,
} from '../src/lib/accompagnants-chat';

const A = 'aaaaaaaa-0000-4000-8000-000000000001';
const message = (id: number, texte = `n° ${id}`): MessageDuChat => ({
  id,
  auteur: A,
  prenom: 'Paul',
  nom: 'Test',
  a_photo: false,
  moi: false,
  texte,
  ecrit_le: '2026-12-14T09:00:00Z',
});

describe('chat des frères', () => {
  it('refuse un message vide, ôte les blancs, borne la longueur', () => {
    expect(EcrireAuChat.safeParse({ texte: '   ' }).success).toBe(false);
    expect(EcrireAuChat.safeParse({}).success).toBe(false);
    expect(EcrireAuChat.safeParse(null).success).toBe(false);
    expect(EcrireAuChat.safeParse({ texte: 12 }).success).toBe(false);
    expect(EcrireAuChat.parse({ texte: '  Bonjour  ' }).texte).toBe('Bonjour');
    expect(EcrireAuChat.safeParse({ texte: 'a'.repeat(LONGUEUR_MAX) }).success).toBe(true);
    expect(EcrireAuChat.safeParse({ texte: 'a'.repeat(LONGUEUR_MAX + 1) }).success).toBe(false);
  });

  it('dit pourquoi, en français', () => {
    const vide = EcrireAuChat.safeParse({ texte: '' });
    expect(vide.success ? '' : vide.error.issues[0].message).toBe('Le message est vide.');
    const absent = EcrireAuChat.safeParse({});
    expect(absent.success ? '' : absent.error.issues[0].message).toBe('Le message est vide.');
    const long = EcrireAuChat.safeParse({ texte: 'a'.repeat(LONGUEUR_MAX + 1) });
    expect(long.success ? '' : long.error.issues[0].message).toMatch(/caractères au plus/);
  });

  it('lit le repère de l’interrogation régulière', () => {
    expect(lireApres(null)).toBeNull();
    expect(lireApres('')).toBeNull();
    expect(lireApres('42')).toBe(42);
    expect(lireApres('0')).toBe(0);
    expect(lireApres('-1')).toBeUndefined();
    expect(lireApres('4.2')).toBeUndefined();
    expect(lireApres('1; drop table')).toBeUndefined();
    expect(lireApres('9'.repeat(16))).toBeUndefined();
  });

  it('fusionne sans doublon, dans l’ordre', () => {
    const avant = [message(1), message(2)];
    const apres = fusionner(avant, [message(4), message(2, 'deux, relu'), message(3)]);
    expect(apres.map((m) => m.id)).toEqual([1, 2, 3, 4]);
    expect(apres[1].texte).toBe('deux, relu');
  });

  it('rend la même liste quand rien n’arrive', () => {
    const avant = [message(1)];
    expect(fusionner(avant, [])).toBe(avant);
  });

  it('ne garde que les plus récents au-delà de la limite', () => {
    const apres = fusionner([message(1), message(2), message(3)], [message(4), message(5)], 3);
    expect(apres.map((m) => m.id)).toEqual([3, 4, 5]);
  });

  it('nomme l’auteur, ou « Frère » sans nom', () => {
    expect(nomDeLAuteur({ prenom: 'Paul', nom: 'Test' })).toBe('Paul Test');
    expect(nomDeLAuteur({ prenom: null, nom: 'Test' })).toBe('Test');
    expect(nomDeLAuteur({ prenom: null, nom: null })).toBe('Frère');
    expect(initialesDeLAuteur({ prenom: 'paul', nom: 'test' })).toBe('PT');
    expect(initialesDeLAuteur({ prenom: null, nom: null })).toBe('?');
  });

  it('donne l’heure de Paris : seule le jour même, avec la date sinon', () => {
    const maintenant = new Date('2026-12-14T15:00:00Z');
    expect(horodatage('2026-12-14T13:05:00Z', maintenant)).toBe('14 h 05');
    expect(horodatage('2026-12-13T13:05:00Z', maintenant)).toBe('13/12 à 14 h 05');
    expect(horodatage('2025-12-13T13:05:00Z', maintenant)).toBe('13/12/2025 à 14 h 05');
  });

  it('compte le jour à Paris, pas en temps universel', () => {
    // 23 h 30 en temps universel le 13 : déjà le 14 à Paris.
    const maintenant = new Date('2026-12-14T08:00:00Z');
    expect(horodatage('2026-12-13T23:30:00Z', maintenant)).toBe('00 h 30');
    // L'été, Paris est à deux heures du temps universel.
    expect(horodatage('2026-07-01T10:00:00Z', new Date('2026-07-01T12:00:00Z'))).toBe('12 h 00');
  });
});

describe('messages non lus du chat', () => {
  it('ramène ce que la base rend à un compte sûr', () => {
    expect(compteNonLus(0)).toBe(0);
    expect(compteNonLus(3)).toBe(3);
    expect(compteNonLus(3.9)).toBe(3);
    expect(compteNonLus(-2)).toBe(0);
    expect(compteNonLus(250)).toBe(PLAFOND_NON_LUS);
    expect(compteNonLus('3')).toBe(0);
    expect(compteNonLus(null)).toBe(0);
    expect(compteNonLus(undefined)).toBe(0);
    expect(compteNonLus(Number.NaN)).toBe(0);
    expect(compteNonLus(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('écrit la pastille : rien, le nombre, ou « 99+ »', () => {
    expect(pastilleNonLus(0)).toBe('');
    expect(pastilleNonLus(-1)).toBe('');
    expect(pastilleNonLus(1)).toBe('1');
    expect(pastilleNonLus(99)).toBe('99');
    expect(pastilleNonLus(100)).toBe('99+');
  });

  it('dit le compte en toutes lettres, au singulier comme au pluriel', () => {
    expect(libelleNonLus(0)).toBe('');
    expect(libelleNonLus(1)).toBe('1 message non lu');
    expect(libelleNonLus(2)).toBe('2 messages non lus');
    expect(libelleNonLus(99)).toBe('99 messages non lus');
    expect(libelleNonLus(100)).toBe('plus de 99 messages non lus');
  });

  it('n’accepte pour repère de lecture qu’un entier positif', () => {
    expect(SignalerLaLecture.safeParse({ jusqu_a: 42 }).success).toBe(true);
    expect(SignalerLaLecture.safeParse({ jusqu_a: 0 }).success).toBe(true);
    expect(SignalerLaLecture.safeParse({ jusqu_a: -1 }).success).toBe(false);
    expect(SignalerLaLecture.safeParse({ jusqu_a: 4.2 }).success).toBe(false);
    expect(SignalerLaLecture.safeParse({ jusqu_a: '42' }).success).toBe(false);
    expect(SignalerLaLecture.safeParse({ jusqu_a: Number.NaN }).success).toBe(false);
    expect(SignalerLaLecture.safeParse({ jusqu_a: Number.MAX_SAFE_INTEGER + 2 }).success).toBe(false);
    expect(SignalerLaLecture.safeParse({}).success).toBe(false);
    expect(SignalerLaLecture.safeParse(null).success).toBe(false);
    const refus = SignalerLaLecture.safeParse({ jusqu_a: 'x' });
    expect(refus.success ? '' : refus.error.issues[0].message).toBe('Repère invalide.');
  });
});
