package expo.modules.sukoongooglesignin

import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// "Continue with Google" through Android's Credential Manager: it shows Google's own account
// picker and hands back a Google ID token, which the app gives to Supabase. The nonce comes
// from JavaScript already hashed, so Google signs that hash into the token.
class SukoonGoogleSignInModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SukoonGoogleSignIn")

    // Returns the ID token, or null when the person closes the picker.
    AsyncFunction("signIn") Coroutine { clientId: String, hashedNonce: String ->
      val activity = appContext.currentActivity
        ?: throw CodedException("ERR_GOOGLE_SIGN_IN", "No screen to show Google sign-in on.", null)

      val option = GetSignInWithGoogleOption.Builder(clientId)
        .setNonce(hashedNonce)
        .build()
      val request = GetCredentialRequest.Builder()
        .addCredentialOption(option)
        .build()

      try {
        // The picker is a screen, so it has to be opened from the main thread.
        val result = withContext(Dispatchers.Main) {
          CredentialManager.create(activity).getCredential(activity, request)
        }
        val credential = result.credential
        if (credential is CustomCredential &&
          credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
        ) {
          GoogleIdTokenCredential.createFrom(credential.data).idToken
        } else {
          throw CodedException("ERR_GOOGLE_SIGN_IN", "Google sent back something unexpected.", null)
        }
      } catch (e: GetCredentialCancellationException) {
        null
      } catch (e: NoCredentialException) {
        throw CodedException("ERR_NO_GOOGLE_ACCOUNT", "No Google account on this phone.", e)
      } catch (e: GetCredentialException) {
        throw CodedException("ERR_GOOGLE_SIGN_IN", e.message ?: "Google sign-in failed.", e)
      }
    }

    // Forgets the account chosen last time, so the picker asks again after signing out.
    AsyncFunction("clearCredentialState") Coroutine { ->
      val context = appContext.reactContext
        ?: throw CodedException("ERR_GOOGLE_SIGN_IN", "No app context to clear Google sign-in on.", null)
      CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
    }
  }
}
