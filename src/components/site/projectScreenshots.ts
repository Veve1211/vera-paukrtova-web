import ceskyKralMobile from "@/assets/project-cesky-kral-mobile.webp";
import ceskyKralShot from "@/assets/project-cesky-kral.webp";
import cisteRecenzeMobile from "@/assets/project-ciste-recenze-mobile.webp";
import cisteRecenzeShot from "@/assets/project-ciste-recenze.webp";
import cveckoMobile from "@/assets/project-cvecko-mobile.webp";
import cveckoShot from "@/assets/project-cvecko.webp";
import kompletoMobile from "@/assets/project-kompleto-mobile.webp";
import kompletoShot from "@/assets/project-kompleto.webp";
import paukrtMobile from "@/assets/project-paukrt-mobile.webp";
import paukrtShot from "@/assets/project-paukrt.webp";
import type { Project } from "@/content/site";

/** Real screenshots of the apps (live sites; prototypes captured from their own code, sample data). */
export const screenshots: Partial<Record<Project["id"], { desktop: string; mobile: string }>> = {
  cvecko: { desktop: cveckoShot, mobile: cveckoMobile },
  "cesky-kral": { desktop: ceskyKralShot, mobile: ceskyKralMobile },
  kompleto: { desktop: kompletoShot, mobile: kompletoMobile },
  "ciste-recenze": { desktop: cisteRecenzeShot, mobile: cisteRecenzeMobile },
  paukrt: { desktop: paukrtShot, mobile: paukrtMobile },
};
