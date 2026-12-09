/** @type {import('next').NextConfig} */
const config = {
  serverExternalPackages: ["pg"],
  // Los .md de contexto se leen del disco en runtime: hay que incluirlos en el bundle de Vercel.
  outputFileTracingIncludes: { "/**": ["./context/**"] },
};
export default config;
