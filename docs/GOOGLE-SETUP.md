# Connect Noteow to Google (once)

Noteow syncs through a Google project that belongs to you. Use the Google account whose Drive should hold the pictures. Menu names in Google's consoles change now and then; the steps stay the same. No paid plan or card is needed for this.

## 1. Make the Firebase project

1. Open https://console.firebase.google.com and create a project. Analytics is not needed.
2. Go to **Authentication**, press **Get started**, choose **Google** as a sign-in provider, enable it and save.
3. Go to **Firestore Database** and create a database. Keep the ID `(default)`, pick a location near you (it cannot be changed later) and start in **production mode**.
4. Open the **Rules** tab, replace everything with the contents of `docs/firestore.rules` and press **Publish**.
5. Open **Project settings**, **General**. Under "Your apps", add a **Web app** with any name. Its config shows `apiKey`. That is the **Web API key** Noteow asks for.

## 2. Allow Drive and make the desktop key

1. Open https://console.cloud.google.com and choose the **same project** at the top.
2. Search for **Google Drive API** and press **Enable**.
3. Open **Google Auth Platform** (older name: OAuth consent screen). Fill in the app name and your email, and choose **External**.
4. Under **Data access**, add the scope `.../auth/drive.file`. It lets Noteow see only the files it made itself.
5. Under **Audience**, press **Publish app** so it says **In production**. If it stays in "Testing", Google signs you out every 7 days.
6. Under **Clients**, create a client of type **Desktop app** and **download the JSON**. Google may show the secret only once, so download it right away.

## 3. Sign in

1. In Noteow open **Settings**, **Sync**. Choose the JSON file, check the project ID, paste the Web API key and press **Save keys**.
2. Press **Sign in with Google**. Your browser opens. Leave the Google Drive box **ticked**.

On a second computer, repeat only part 3 with the same two keys.

Keep the JSON file out of this repository and do not send it to anyone, including in chat.

## If something goes wrong

| Message | Fix |
|---|---|
| Google refused access: Missing or insufficient permissions | Publish the rules from step 1.4 |
| Google refused access: ... API has not been used | Step 2.2 was done in another project, or wait a few minutes |
| INVALID_IDP_RESPONSE when signing in | The desktop client is from another project. Make it in the Firebase project |
| API key not valid | Copy `apiKey` again from step 1.5 |
| Google Drive was not allowed | Sign in again and tick the Drive box |
