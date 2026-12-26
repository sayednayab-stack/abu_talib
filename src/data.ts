/** Everything written on the site about Abu Talib. Change it here. */
export const PERSON = {
  name: 'Abu Talib',
  intro: "I'm in my 5th semester of Electronics. I design circuit boards and build the robots that run on them.",
};

/** Empty entries are not shown. Fill in what he wants public and a contact block appears at the end. */
export const CONTACT = {
  email: '',
  phone: '',
  github: '',
  linkedin: '',
  instagram: '',
};

export const EDUCATION = [
  { level: 'School', name: 'I.S Marol School', place: 'Savanur', wave: 'sine' },
  { level: 'Diploma', name: 'GPT Bankapur', place: 'Bankapur', wave: 'square' },
  { level: 'B.E. Electronics, 5th semester', name: 'SKSVMACET', place: 'Laxmeshwar', wave: 'radio' },
] as const;
