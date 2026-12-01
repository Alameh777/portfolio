import { branches, chapters, profile } from "./profile";

/** schema.org Person (spec §12 SEO), built from the same content as the site. */
export function personJsonLd() {
  const current = chapters.flatMap((c) => c.roles).filter((r) => r.end === "Present");
  const school = chapters.find((c) => c.order === 0)?.roles[0];
  const data = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: profile.title.split(" · ")[0],
    description: profile.summary,
    email: `mailto:${profile.email}`,
    telephone: profile.phone,
    address: { "@type": "PostalAddress", addressCountry: profile.location },
    sameAs: [profile.links.linkedin, profile.links.github],
    worksFor: current.map((r) => ({ "@type": "Organization", name: r.org })),
    ...(school && { alumniOf: { "@type": "CollegeOrUniversity", name: school.org } }),
    knowsAbout: branches.flatMap((b) => b.skills),
  };
  // keep "</script>" sequences out of the inline script
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}
