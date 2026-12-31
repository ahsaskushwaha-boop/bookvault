# BookVault Android APK

APK file: **`BookVault.apk`** (in this folder, signed release build, Android 7.0+ / API 24+).

The APK is the Android client for your BookVault store & admin panel. It is **pre-configured with the live Render server**: `https://bookvault-lgn1.onrender.com` — just install and open, no setup needed. You can still change the server URL anytime from the **⋮** menu (for local Wi-Fi testing or a different host).

## 1. Start the server on your computer
Double-click **`start-server.bat`** (or run):
```bat
cd /d C:\Users\ahsas\OneDrive\Desktop\ebook\server
npm run dev
```
The server listens on port **4000** on all network interfaces.

## 2. Find your computer's LAN IP
Run `ipconfig` in Command Prompt and note the **IPv4 Address** of your Wi-Fi adapter (e.g. `192.168.1.5`).

> Phone and computer must be connected to the same Wi-Fi network. If Windows Firewall blocks the connection, allow Node.js / port 4000.

## 3. Install and open the APK on your Android phone
- Transfer `BookVault.apk` to your phone and install it (allow "Install unknown apps" when prompted).
- The APK already opens the live Render server automatically. For local testing, enter:
  ```
  http://192.168.1.5:4000
  ```
- Tap **Connect**. The store will open inside the app.
- You can change the server URL later from the **⋮** menu → **Change server URL**.

## 4. Use the app
- **Buy books**: tap Buy Now → fill details → WhatsApp opens automatically with book/price/customer info.
- **Admin (hidden)**: there is no visible Admin link. Tap the **BookVault logo** 30 times (header or footer logo) to open the admin login. Username `vijay`, password `vijay@12345` (change it in Settings after login). From there upload books, view buyers, and click **Unlock** after payment confirmation.
- **Download**: buyers open their private access link and tap Download Ebook — the APK saves the file to the phone's Downloads folder.

## Hosting option
Instead of a local Wi-Fi IP, you can enter any hosted HTTPS URL (e.g. `https://yourstore.com`) in the app. In that case deploy `server/` to a Node host and set `PORT` accordingly.

## Rebuilding the APK
```powershell
$env:JAVA_HOME='C:\Users\ahsas\.jdks\jbr-21.0.13.1'
$env:ANDROID_HOME='C:\Users\ahsas\AppData\Local\Android\Sdk'
& 'C:\Users\ahsas\.gradle\wrapper\dists\gradle-8.7-bin\bhs2wmbdwecv87pi65oeuq5iu\gradle-8.7\bin\gradle.bat' -p 'C:\Users\ahsas\OneDrive\Desktop\ebook\android' assembleRelease --offline --no-daemon
```
Then copy `android\app\build\outputs\apk\release\app-release.apk` to `BookVault.apk`.

> Note: After changing frontend code, run `cd client && npm run build` so the server serves the updated UI before using the APK.
