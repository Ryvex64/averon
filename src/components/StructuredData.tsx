import { ABOUT, CONTACT, SITE, SKILLS, SOCIAL } from '@/content/site';

const home = `${SITE.url}/`;
const id = (name: string) => `${home}#${name}`;
/** Profiles elsewhere on the web (not the mailto: link) */
const sameAs = SOCIAL.flatMap((s) => (s.href.startsWith('https://') ? [s.href] : []));

/** schema.org description of the site and the person behind it, for Google and other crawlers. */
const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': id('website'),
      url: home,
      name: SITE.name,
      description: SITE.description,
      inLanguage: 'en',
      publisher: { '@id': id('person') },
    },
    {
      '@type': 'ProfilePage',
      '@id': id('profile'),
      url: home,
      name: SITE.title,
      isPartOf: { '@id': id('website') },
      mainEntity: { '@id': id('person') },
    },
    {
      '@type': 'Person',
      '@id': id('person'),
      name: SITE.name,
      url: home,
      jobTitle: SITE.roles,
      description: ABOUT.body,
      knowsAbout: [...SKILLS.items, ...SKILLS.more].map((s) => s.name),
      email: CONTACT.email,
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  ],
};

export default function StructuredData() {
  return (
    <script
      type="application/ld+json"
      // `<` escaped so no string in the data can close the script tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, '\\u003c') }}
    />
  );
}
