import type { MetadataRoute } from "next";
import { MANIFIESTO_DEL_SITIO } from "@/compartido/sitio/metadata-del-sitio";

export default function manifest(): MetadataRoute.Manifest {
  return MANIFIESTO_DEL_SITIO;
}
