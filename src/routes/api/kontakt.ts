import { createFileRoute } from "@tanstack/react-router";

import { contactEnvFromProcess, handleContact } from "@/lib/contact-server";

export const Route = createFileRoute("/api/kontakt")({
  server: {
    handlers: {
      POST: ({ request }) => handleContact(request, contactEnvFromProcess()),
    },
  },
});
