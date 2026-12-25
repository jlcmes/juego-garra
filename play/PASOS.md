# Publicar en Google Play

## 1. Página web

1. En GitHub: **Settings > General > Danger Zone > Change visibility > Public** (sin GitHub Pro, Pages solo funciona con repositorios públicos).
2. **Settings > Pages > Deploy from a branch**, rama `main`, carpeta `/docs`, **Save**.
3. En un par de minutos funcionan https://jlcmes.github.io/juego-garra/ y la política de privacidad, que Google Play exige.

## 2. Firma

La clave de firma **no está en este repositorio** ni debe estarlo nunca. Guárdala en un sitio seguro.

En **Settings > Secrets and variables > Actions > New repository secret**, crea dos secretos:

- `KEYSTORE_BASE64`: la clave en base64
- `KEYSTORE_PASSWORD`: su contraseña

Para crear una clave distinta:

```
keytool -genkeypair -v -storetype PKCS12 -keystore garra.jks -alias garra -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 garra.jks
```

## 3. Conseguir la app

1. **Actions > App de Android > Run workflow**.
2. Al terminar, descarga `garra-para-google-play` y descomprímelo: dentro está el `.aab`.

`garra-para-probar` contiene un `.apk` que se puede instalar directamente en un móvil.

## 4. Google Play Console

1. Hace falta una cuenta de desarrollador, con un pago único de alta y verificación de identidad: https://play.google.com/console
2. **Crear aplicación**: juego, gratis, español.
3. Rellena la ficha y el contenido con [`FICHA.md`](FICHA.md).
4. Sube el `.aab` a **Pruebas > Prueba interna** y acepta la firma de aplicaciones de Google Play.
5. Si la cuenta es personal y se creó después del 13 de noviembre de 2023, antes de publicar para todos hay que hacer una **prueba cerrada con al menos 12 personas apuntadas durante 14 días seguidos**, y después solicitar el acceso a producción.

## 5. Actualizar

Cada compilación lleva un número de versión mayor que la anterior. Para actualizar, sube el `.aab` nuevo.

El identificador `io.github.jlcmes.garra` no se puede cambiar una vez subida la app.
