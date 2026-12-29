# Ammi aaj kaa pakaye ke

Ghar ka roz ka menu: nashta, dopahar aur raat. Android aur iPhone dono mein install hota hai.

- `index.html`: app
- `cloud.js`, `config.js`: online menu, super admin, phones ki ijazat (Firebase)
- `firestore.rules`: Firebase console > Firestore > Rules mein daalo (`ADMIN_UID` ki jagah admin account ka User UID)
- `notify/` aur `.github/workflows/notify.yml`: roz ki notification

Service account key sirf GitHub > Settings > Secrets and variables > Actions mein `FIREBASE_SA` naam se rakho. Repo ki kisi file mein kabhi nahi.
