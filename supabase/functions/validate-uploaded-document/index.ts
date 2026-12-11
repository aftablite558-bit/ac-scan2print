import {handleValidateUploadedDocument} from '../_shared/handlers.ts';
import {
  loadDenoBackendEnv,
  SupabaseBackendPort,
} from '../_shared/supabaseAdapter.ts';

declare const Deno: {
  serve(handler: (req: Request) => Promise<Response> | Response): void;
};

Deno.serve(async (req: Request) => {
  try {
    const env = loadDenoBackendEnv();
    const port = new SupabaseBackendPort(env);
    return await handleValidateUploadedDocument(req, {env, port});
  } catch {
    return new Response(
      JSON.stringify({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Unexpected server error.',
        },
      }),
      {status: 500, headers: {'Content-Type': 'application/json'}},
    );
  }
});
