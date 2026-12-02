/// <reference types="astro/client" />
/// <reference types="@cloudflare/workers-types" />

declare namespace App {
  interface Locals {
    bindings: import("./lib/site").Bindings;
    admin?: { email: string };
  }
}
