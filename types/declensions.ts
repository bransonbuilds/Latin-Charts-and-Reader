export type Case = 'Nom' | 'Gen' | 'Dat' | 'Acc' | 'Abl';
export type Number = 'Singular' | 'Plural';
export type Declension = 1 | 2 | 3 | 4 | 5;
export type Pronoun = 'is' | 'hic' | 'ille' | 'qui';

export interface DeclensionEndings {
  [key: string]: {
    Singular: string;
    Plural: string;
  };
}

export const DECLENSION_ENDINGS: Record<Declension, DeclensionEndings> = {
  1: {
    Nom: { Singular: 'a', Plural: 'ae' },
    Gen: { Singular: 'ae', Plural: 'ārum' },
    Dat: { Singular: 'ae', Plural: 'īs' },
    Acc: { Singular: 'am', Plural: 'ās' },
    Abl: { Singular: 'ā', Plural: 'īs' },
  },
  2: {
    Nom: { Singular: 'us', Plural: 'ī' },
    Gen: { Singular: 'ī', Plural: 'ōrum' },
    Dat: { Singular: 'ō', Plural: 'īs' },
    Acc: { Singular: 'um', Plural: 'ōs' },
    Abl: { Singular: 'ō', Plural: 'īs' },
  },
  3: {
    Nom: { Singular: '—', Plural: 'ēs' },
    Gen: { Singular: 'is', Plural: 'um' },
    Dat: { Singular: 'ī', Plural: 'ibus' },
    Acc: { Singular: 'em', Plural: 'ēs' },
    Abl: { Singular: 'e', Plural: 'ibus' },
  },
  4: {
    Nom: { Singular: 'us', Plural: 'ūs' },
    Gen: { Singular: 'ūs', Plural: 'uum' },
    Dat: { Singular: 'uī', Plural: 'ibus' },
    Acc: { Singular: 'um', Plural: 'ūs' },
    Abl: { Singular: 'ū', Plural: 'ibus' },
  },
  5: {
    Nom: { Singular: 'ēs', Plural: 'ēs' },
    Gen: { Singular: 'eī', Plural: 'ērum' },
    Dat: { Singular: 'eī', Plural: 'ēbus' },
    Acc: { Singular: 'em', Plural: 'ēs' },
    Abl: { Singular: 'ē', Plural: 'ēbus' },
  },
};

export const PRONOUN_ENDINGS: Record<Pronoun, DeclensionEndings> = {
  is: {
    Nom: { Singular: 'is', Plural: 'ī' },
    Gen: { Singular: 'eius', Plural: 'eōrum' },
    Dat: { Singular: 'eī', Plural: 'eīs' },
    Acc: { Singular: 'eum', Plural: 'eōs' },
    Abl: { Singular: 'eō', Plural: 'eīs' },
  },
  hic: {
    Nom: { Singular: 'hic', Plural: 'hī' },
    Gen: { Singular: 'huius', Plural: 'hōrum' },
    Dat: { Singular: 'huic', Plural: 'hīs' },
    Acc: { Singular: 'hunc', Plural: 'hōs' },
    Abl: { Singular: 'hōc', Plural: 'hīs' },
  },
  ille: {
    Nom: { Singular: 'ille', Plural: 'illī' },
    Gen: { Singular: 'illius', Plural: 'illōrum' },
    Dat: { Singular: 'illī', Plural: 'illīs' },
    Acc: { Singular: 'illum', Plural: 'illōs' },
    Abl: { Singular: 'illō', Plural: 'illīs' },
  },
  qui: {
    Nom: { Singular: 'quī', Plural: 'quī' },
    Gen: { Singular: 'cuius', Plural: 'quōrum' },
    Dat: { Singular: 'cuī', Plural: 'quibus' },
    Acc: { Singular: 'quem', Plural: 'quōs' },
    Abl: { Singular: 'quō', Plural: 'quibus' },
  },
};

export const CASES: Case[] = ['Nom', 'Gen', 'Dat', 'Acc', 'Abl'];
export const NUMBERS: Number[] = ['Singular', 'Plural'];

