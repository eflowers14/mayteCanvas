### Flowers INC
This is a personal project for an aunt of mine who needed to portray her paintings, I just hope someone buys at least one

To get started, take a look at src/app/page.tsx.

I got help from firebase studio, deepseek and copilot

## Firebase gallery editing

The public site remains hosted on Vercel. Firebase Authentication signs in the editor, and Firestore stores painting details. Firestore rules allow public reads and restrict painting changes to the editor UID. Images use existing `/media/` files or Cloudinary Secure URLs; Firebase Storage is not used.

1. Copy `.env.example` to `.env.local` and fill in the Firebase Web app values from Firebase Console. Set the same `NEXT_PUBLIC_FIREBASE_*` variables in the Vercel project settings.
2. In Firebase Authentication settings, authorize `mayte-canvas.vercel.app` and any Vercel preview domain used for testing.
3. Sign in to Firebase CLI, then deploy only the Firestore rules:

   ```sh
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules --project mayte-gallery
   ```

4. Visit `/manage`, sign in as the configured editor, and import the original gallery if Firestore is empty.

Keep the Firebase project on Spark. Do not enable Firebase Storage or deploy the site through Firebase Hosting for this setup.

# I need to:
What does slug means

See how to integrate the changes i made to the page in production 

Change the Logo for One more Personal

Look up what does it means those error that my console its giving me

