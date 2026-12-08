import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";

import paukrtShot from "@/assets/project-paukrt.webp";
import { ContactForm } from "@/components/site/ContactForm";
import { Footer } from "@/components/site/Footer";
import { screenshots } from "@/components/site/projectScreenshots";
import { content, expertWebsitesPath, links, siteUrl } from "@/content/site";

const copy = content.expertWebsites;
const pageUrl = `${siteUrl}${expertWebsitesPath}`;
const homeUrl = `${siteUrl}/`;
// Bump the file name whenever the image changes: LinkedIn caches previews by image URL.
const ogImage = `${siteUrl}/og-weby-pro-odborniky-v1.jpg`;
const caseStudy = content.projects.items.find((project) => project.id === "paukrt");
/** Apps shown on the service page: every project with a link, except the case study above. */
const apps = content.projects.items.filter((project) => project.id !== "paukrt" && project.url);
/** Plain text for the structured data: search engines do not need non-breaking spaces. */
const plain = (text: string) => text.replace(/\u00a0/g, " ");

/** Structured data for Google and Seznam: the service, who provides it and where the page sits. */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Service",
      "@id": `${pageUrl}#service`,
      name: plain(copy.heading),
      serviceType: copy.serviceType,
      description: plain(copy.description),
      url: pageUrl,
      image: ogImage,
      inLanguage: "cs",
      areaServed: { "@type": "Country", name: copy.areaServed },
      audience: { "@type": "Audience", audienceType: plain(copy.audience) },
      provider: {
        "@type": "Person",
        "@id": `${homeUrl}#person`,
        name: content.hero.name,
        url: homeUrl,
        ...(links.email ? { email: links.email } : {}),
        sameAs: [links.linkedin],
      },
      ...(caseStudy?.url
        ? {
            subjectOf: {
              "@type": "WebSite",
              name: plain(copy.caseHeading),
              url: caseStudy.url,
            },
          }
        : {}),
    },
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: plain(copy.title),
      description: plain(copy.description),
      inLanguage: "cs",
      keywords: copy.searchPhrases.join(", "),
      isPartOf: { "@id": `${homeUrl}#website` },
      about: { "@id": `${pageUrl}#service` },
      primaryImageOfPage: { "@type": "ImageObject", url: ogImage, width: 1200, height: 627 },
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: content.hero.name, item: homeUrl },
        { "@type": "ListItem", position: 2, name: plain(copy.linkLabel), item: pageUrl },
      ],
    },
  ],
};

export const Route = createFileRoute("/weby-pro-odborniky")({
  head: () => ({
    meta: [
      { title: copy.title },
      { name: "description", content: copy.description },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Věra Paukrtová" },
      { property: "og:title", content: copy.title },
      { property: "og:description", content: copy.shareDescription },
      { property: "og:url", content: pageUrl },
      { property: "og:image", content: ogImage },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "627" },
      { property: "og:image:alt", content: copy.shareImageAlt },
      { property: "og:locale", content: "cs_CZ" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: copy.title },
      { name: "twitter:description", content: copy.shareDescription },
      { name: "twitter:image", content: ogImage },
      { name: "twitter:image:alt", content: copy.shareImageAlt },
    ],
    links: [{ rel: "canonical", href: pageUrl }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(structuredData) }],
  }),
  component: ExpertWebsites,
});

function ExpertWebsites() {
  return (
    <>
      <header id="top" className="mx-auto max-w-7xl px-5 pt-5 sm:px-8">
        <a
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {copy.back}
        </a>
      </header>
      <main>
        <section className="bg-aura">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
            <p className="font-display text-xl text-primary">{content.hero.name}</p>
            <h1 className="mt-4 max-w-4xl font-display text-5xl leading-tight text-balance sm:text-7xl">
              {copy.heading}
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed sm:text-xl">{copy.description}</p>
            <a
              href="#poptavka"
              className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {copy.contactLink}
              <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="max-w-3xl border-l-2 border-primary pl-5 sm:pl-8">
            <h2 className="font-display text-3xl sm:text-5xl">{copy.approachHeading}</h2>
            <p className="mt-4 text-lg leading-relaxed">{copy.approachText}</p>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
          <h2 className="font-display text-3xl sm:text-5xl">{copy.offerHeading}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {copy.offer.map((item) => (
              <div key={item.title} className="border-t border-border pt-5">
                <h3 className="font-display text-2xl">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-14 sm:px-8 sm:pb-20 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <h2 className="font-display text-3xl text-balance sm:text-5xl">{copy.caseHeading}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">{copy.caseText}</p>
            {caseStudy?.url && (
              <a
                href={caseStudy.url}
                className="mt-5 inline-flex min-h-11 items-center gap-2 font-medium text-primary underline underline-offset-4"
              >
                {copy.caseLink}
                <ArrowUpRight className="size-4" aria-hidden />
              </a>
            )}
          </div>
          <img
            src={paukrtShot}
            alt={`${copy.caseHeading} – ${content.ui.desktopView}`}
            width={1440}
            height={900}
            loading="lazy"
            decoding="async"
            className="h-auto w-full rounded-2xl border border-border shadow-soft"
          />
        </section>
        {apps.length > 0 && (
          <section className="mx-auto max-w-7xl px-5 pb-14 sm:px-8 sm:pb-20">
            <h2 className="font-display text-3xl text-balance sm:text-5xl">{copy.appsHeading}</h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed">{copy.appsIntro}</p>
            <ul className="mt-8 grid gap-8 sm:grid-cols-2">
              {apps.map((app) => {
                const shot = screenshots[app.id];
                return (
                  <li key={app.id} className="flex flex-col">
                    {shot && (
                      <img
                        src={shot.desktop}
                        alt={`${app.name} – ${content.ui.desktopView}`}
                        width={1440}
                        height={900}
                        loading="lazy"
                        decoding="async"
                        className="h-auto w-full rounded-2xl border border-border shadow-soft"
                      />
                    )}
                    <p className="mt-4 text-sm font-medium text-primary">
                      {app.kind} · {app.statusLabel}
                    </p>
                    <h3 className="mt-1 font-display text-2xl">{app.name}</h3>
                    <p className="mt-2 leading-relaxed text-muted-foreground">{app.summary}</p>
                    {app.url && app.urlLabel && (
                      <a
                        href={app.url}
                        className="mt-3 inline-flex min-h-11 items-center gap-2 self-start font-medium text-primary underline underline-offset-4"
                      >
                        {app.urlLabel}
                        <ArrowUpRight className="size-4" aria-hidden />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <section className="mx-auto max-w-7xl px-5 pb-14 sm:px-8 sm:pb-20">
          <div className="rounded-[2rem] bg-muted px-5 py-10 sm:px-10 sm:py-12">
            <h2 className="font-display text-3xl sm:text-4xl">{copy.otherHeading}</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed">{copy.otherText}</p>
            <a
              href="#poptavka"
              className="mt-6 inline-flex min-h-11 items-center gap-2 font-medium text-primary underline underline-offset-4"
            >
              {copy.otherLink}
              <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </section>
        <section
          id="poptavka"
          className="mx-3 rounded-[2rem] bg-night px-5 py-14 text-night-foreground sm:mx-5 sm:px-8 sm:py-20"
        >
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
            <div>
              <h2 className="font-display text-3xl sm:text-5xl">{copy.contactHeading}</h2>
              <p className="mt-4 text-lg leading-relaxed">{copy.contactIntro}</p>
              {links.email && <p className="mt-4 text-sm break-all">{links.email}</p>}
            </div>
            <ContactForm />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
