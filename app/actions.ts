"use server";

import { revalidatePath } from "next/cache";

// Se llama después de guardar: las pantallas vuelven a leer los datos
export async function refrescar() {
  revalidatePath("/", "layout");
}
