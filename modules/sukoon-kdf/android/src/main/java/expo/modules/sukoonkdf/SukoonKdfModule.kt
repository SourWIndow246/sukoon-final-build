package expo.modules.sukoonkdf

import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

// The backup's password step, PBKDF2-HMAC-SHA256 (RFC 8018), over Android's own HMAC-SHA256.
// It works on the password's bytes exactly as JavaScript sends them (UTF-8, in base64), not on
// Java chars, so the key always matches the JavaScript version in src/backup/envelope.ts.
class SukoonKdfModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SukoonKdf")

    // Async functions run off the JavaScript thread, so the app stays responsive meanwhile.
    AsyncFunction("pbkdf2Sha256") { password: String, salt: String, iterations: Int, length: Int ->
      val key = pbkdf2Sha256(
        Base64.decode(password, Base64.NO_WRAP),
        Base64.decode(salt, Base64.NO_WRAP),
        iterations,
        length,
      )
      Base64.encodeToString(key, Base64.NO_WRAP)
    }
  }
}

private const val HASH_BYTES = 32

internal fun pbkdf2Sha256(password: ByteArray, salt: ByteArray, iterations: Int, length: Int): ByteArray {
  require(iterations >= 1) { "iterations must be at least 1" }
  require(length in 1..1024) { "length must be 1 to 1024" }
  val mac = Mac.getInstance("HmacSHA256")
  // HMAC pads its key with zeros, so an empty key is the same as one zero byte; SecretKeySpec
  // refuses an empty array.
  mac.init(SecretKeySpec(if (password.isEmpty()) ByteArray(1) else password, "HmacSHA256"))

  val out = ByteArray(length)
  var offset = 0
  var block = 1
  while (offset < length) {
    mac.update(salt)
    mac.update(
      byteArrayOf((block ushr 24).toByte(), (block ushr 16).toByte(), (block ushr 8).toByte(), block.toByte()),
    )
    var u = mac.doFinal()
    val t = u.copyOf()
    for (round in 1 until iterations) {
      u = mac.doFinal(u)
      for (i in t.indices) t[i] = (t[i].toInt() xor u[i].toInt()).toByte()
    }
    val take = minOf(HASH_BYTES, length - offset)
    System.arraycopy(t, 0, out, offset, take)
    offset += take
    block++
  }
  return out
}
