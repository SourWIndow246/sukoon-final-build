// The two Deno calls the edge functions make, so they can be type-checked without Deno installed.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};
