This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Controlador de stock de mallas

Página privada para cargar las mallas de cada tanda, marcar ventas y ver ganancias y reparto entre los cuatro socios.

- **Link**: entrá al panel (`/admin`) → **Stock mallas** y copiá el link (`/stock/<clave>`). Cualquiera que lo tenga puede ver y modificar todo, sin usuario. Si se filtra, tocá **Generar link nuevo**.
- **Tablas**: se crean solas la primera vez que se usa (también está la migración `20261204120000_stock_mallas`).
- **Fotos y videos**: se suben directo del navegador a Cloudinary (usa `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`). Máximo 100 MB por video.
- **Cuentas**: ganancia neta = recaudado − gasto total (si no cargan el gasto total, se usa costo de las mallas + envío). Se reparte en 4 partes iguales; "se lleva" = lo que puso + su parte.
- **Señas**: hay que poner quién la señó (el cliente) y cuál de los cuatro cobró la seña. Una malla señada queda reservada (no se puede vender a otro). La seña cuenta como plata cobrada por quien la cobró y suma a la ganancia; al completar la venta se carga el precio total y la seña ya queda descontada de lo que falta cobrar.
- **Se la queda un socio**: en **Vender** está la opción **Me la quedo yo**. No entra plata: la malla cuenta al costo (la tanda no gana ni pierde con ella) y a quien se la queda se le descuenta lo que costó de lo que se lleva en el reparto. Se deshace borrándola de la lista de ventas.
- **Precios**: no hay precio fijo por malla; cada venta guarda el suyo (al vender se muestran los precios anteriores de referencia).
- **Detalles (por unidad)**: si de un modelo hay 3 M y una sola tiene una falla, se marca *esa* unidad con detalle dentro del talle (botón "Marcar una unidad con detalle"). Contar qué tiene y subir al menos una foto o video es obligatorio. Las unidades con detalle aparecen en naranja con borde punteado (`M ⚠`); si todo lo que queda de un modelo tiene detalle, la tarjeta entera va en naranja. Al vender o señar un talle que tiene de las dos, hay que elegir cuál ("la que tiene detalle" o "una sin detalle").
- **Copiar medidas**: el botón **Medidas** de cada malla copia en un solo mensaje los talles disponibles con largo, cintura, botamanga, cómo calza y qué tiene cada unidad con detalle, listo para pegar en WhatsApp. **Copiar lista** hace lo mismo con todas las mallas que muestran los filtros.
- **Filtros**: por modelo (buscador), por talle (con cuántas quedan de cada uno) y con o sin detalle. Cada tarjeta muestra los talles disponibles separados en sin detalle (`M ×2`) y con detalle (`M ⚠`).
- **Análisis**: cada tanda tiene una fecha de arranque ("¿Cuándo arrancó?" en *Gasto, envío y aportes*). La pestaña **Análisis** muestra días corriendo, % vendido y proyección de cuándo se termina, en cuántos días se recuperó lo invertido (gráfico de plata cobrada contra el gasto), ritmo de venta, cuánto tarda en venderse cada malla, precio y ganancia promedio, qué talles salen más, quién vendió más, a cuánto se venden las con detalle contra las sanas y qué sigue sin moverse. En **Total** se comparan los tiempos de todas las tandas.
- **Migraciones**: `20261205120000_stock_detalles_por_unidad` pasa los detalles viejos (que eran de toda la malla) a una unidad del primer talle; la app también lo hace sola al arrancar.
