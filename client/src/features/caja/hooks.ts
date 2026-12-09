"use client";

import { useEffect } from "react";
import { io } from "socket.io-client";

export function useCorreccionesDeCaja(recargar: () => void) {
  useEffect(() => {
    const canal = io("/caja", { path: "/api/tiempo-real", addTrailingSlash: false });
    canal.on("correccion-confirmada", recargar);
    return () => {
      canal.off("correccion-confirmada", recargar);
      canal.disconnect();
    };
  }, [recargar]);
}
