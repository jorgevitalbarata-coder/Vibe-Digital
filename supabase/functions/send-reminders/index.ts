Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }
  return Response.json(
    { error: "The legacy Agenda reminder service has been disabled. Vibe Digital does not use this endpoint." },
    { status: 410 },
  );
});
