/**
 * Kiosk ("start on power-up") mode. Applied ONLY by app.config.js when the
 * build sets KIOSK_MODE=1 (the `kiosk` EAS profile). The `test` profile never
 * includes any of this.
 *
 * Adds, for a tablet where this app has been made device owner
 * (adb shell dpm set-device-owner <package>/.KioskAdminReceiver):
 *  - a device-admin receiver (needed to become device owner),
 *  - the app as a home screen (HOME intent filter), so Android opens it on boot,
 *  - on launch: lock task mode (replaces manual pinning), app pinned as the
 *    persistent home app, lock screen and status bar disabled,
 *  - a small native module (KioskModule) so the setup screen can unlock the
 *    tablet for maintenance or hand back device ownership.
 */
const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withMainActivity,
  withMainApplication,
} = require('expo/config-plugins');

const RECEIVER = '.KioskAdminReceiver';

function kotlinFiles(pkg) {
  return {
    'KioskAdminReceiver.kt': `package ${pkg}

import android.app.admin.DeviceAdminReceiver

/** Lets this app be made device owner, which kiosk (lock task) mode needs. */
class KioskAdminReceiver : DeviceAdminReceiver()
`,
    'KioskSetup.kt': `package ${pkg}

import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.util.Log

/** Called from MainActivity.onCreate in kiosk builds. Does nothing unless this app is device owner. */
object KioskSetup {
  fun admin(context: Context) = ComponentName(context, KioskAdminReceiver::class.java)

  fun isDeviceOwner(context: Context): Boolean {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    return dpm.isDeviceOwnerApp(context.packageName)
  }

  fun apply(activity: Activity) {
    try {
      if (!isDeviceOwner(activity)) return
      val dpm = activity.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
      val admin = admin(activity)
      dpm.setLockTaskPackages(admin, arrayOf(activity.packageName))
      val home = IntentFilter(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_HOME)
        addCategory(Intent.CATEGORY_DEFAULT)
      }
      dpm.addPersistentPreferredActivity(admin, home, ComponentName(activity, activity.javaClass))
      dpm.setKeyguardDisabled(admin, true)
      dpm.setStatusBarDisabled(admin, true)
      activity.startLockTask()
    } catch (e: Exception) {
      Log.w("KioskSetup", "Could not enter kiosk mode", e)
    }
  }
}
`,
    'KioskModule.kt': `package ${pkg}

import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/** Lets the setup screen see and control kiosk mode. Only exists in kiosk builds. */
class KioskModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "KioskModule"

  @ReactMethod
  fun getStatus(promise: Promise) {
    val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    val map = Arguments.createMap()
    map.putBoolean("deviceOwner", KioskSetup.isDeviceOwner(ctx))
    map.putBoolean("locked", am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE)
    promise.resolve(map)
  }

  /** Leave lock task until the app is next opened (e.g. after a restart). */
  @ReactMethod
  fun unlock(promise: Promise) {
    val activity = ctx.currentActivity
    if (activity == null) { promise.reject("no_activity", "App is not in front"); return }
    activity.runOnUiThread {
      try {
        if (KioskSetup.isDeviceOwner(ctx)) {
          val dpm = ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
          val admin = KioskSetup.admin(ctx)
          dpm.setStatusBarDisabled(admin, false)
          dpm.setKeyguardDisabled(admin, false)
        }
        activity.stopLockTask()
        promise.resolve(true)
      } catch (e: Exception) { promise.reject("unlock_failed", e) }
    }
  }

  @ReactMethod
  fun lock(promise: Promise) {
    val activity = ctx.currentActivity
    if (activity == null) { promise.reject("no_activity", "App is not in front"); return }
    activity.runOnUiThread {
      KioskSetup.apply(activity)
      promise.resolve(true)
    }
  }

  /** Gives up device ownership so the tablet can be used normally again (no factory reset). */
  @ReactMethod
  fun releaseDeviceOwner(promise: Promise) {
    val activity = ctx.currentActivity
    try {
      val dpm = ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
      if (!dpm.isDeviceOwnerApp(ctx.packageName)) { promise.resolve(false); return }
      val admin = KioskSetup.admin(ctx)
      activity?.runOnUiThread { try { activity.stopLockTask() } catch (_: Exception) {} }
      dpm.clearPackagePersistentPreferredActivities(admin, ctx.packageName)
      dpm.setStatusBarDisabled(admin, false)
      dpm.setKeyguardDisabled(admin, false)
      dpm.setLockTaskPackages(admin, arrayOf())
      @Suppress("DEPRECATION")
      dpm.clearDeviceOwnerApp(ctx.packageName)
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("release_failed", e) }
  }
}
`,
    'KioskPackage.kt': `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class KioskPackage : ReactPackage {
  override fun createNativeModules(ctx: ReactApplicationContext): List<NativeModule> = listOf(KioskModule(ctx))
  override fun createViewManagers(ctx: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
`,
  };
}

const DEVICE_ADMIN_XML = `<?xml version="1.0" encoding="utf-8"?>
<device-admin>
  <uses-policies />
</device-admin>
`;

function withKioskFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = cfg.android.package;
      const root = cfg.modRequest.platformProjectRoot;
      const javaDir = path.join(root, 'app/src/main/java', ...pkg.split('.'));
      fs.mkdirSync(javaDir, { recursive: true });
      for (const [name, body] of Object.entries(kotlinFiles(pkg))) {
        fs.writeFileSync(path.join(javaDir, name), body);
      }
      const xmlDir = path.join(root, 'app/src/main/res/xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, 'kiosk_device_admin.xml'), DEVICE_ADMIN_XML);
      return cfg;
    },
  ]);
}

function withKioskManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    // Device admin receiver.
    app.receiver = (app.receiver || []).filter((r) => r.$['android:name'] !== RECEIVER);
    app.receiver.push({
      $: {
        'android:name': RECEIVER,
        'android:exported': 'true',
        'android:permission': 'android.permission.BIND_DEVICE_ADMIN',
      },
      'meta-data': [{ $: { 'android:name': 'android.app.device_admin', 'android:resource': '@xml/kiosk_device_admin' } }],
      'intent-filter': [{ action: [{ $: { 'android:name': 'android.app.action.DEVICE_ADMIN_ENABLED' } }] }],
    });
    // Main activity is also a home screen, so Android opens it at boot.
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    main['intent-filter'] = main['intent-filter'] || [];
    const hasHome = main['intent-filter'].some((f) =>
      (f.category || []).some((c) => c.$['android:name'] === 'android.intent.category.HOME'),
    );
    if (!hasHome) {
      main['intent-filter'].push({
        action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.HOME' } },
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
        ],
      });
    }
    return cfg;
  });
}

function withKioskActivity(config) {
  return withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('KioskSetup.apply(this)')) {
      const re = /(\n([ \t]*)super\.onCreate\([^\n]*\)\n)/;
      if (!re.test(src)) throw new Error('withKioskMode: could not find super.onCreate(...) in MainActivity');
      src = src.replace(re, (m, line, indent) => `${line}${indent}KioskSetup.apply(this)\n`);
    }
    cfg.modResults.contents = src;
    return cfg;
  });
}

function withKioskPackage(config) {
  return withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('add(KioskPackage())')) {
      const re = /(PackageList\(this\)\.packages\.apply\s*\{\n)/;
      if (!re.test(src)) throw new Error('withKioskMode: could not find PackageList(this).packages.apply in MainApplication');
      src = src.replace(re, (m) => `${m}              add(KioskPackage())\n`);
    }
    cfg.modResults.contents = src;
    return cfg;
  });
}

module.exports = function withKioskMode(config) {
  config = withKioskFiles(config);
  config = withKioskManifest(config);
  config = withKioskActivity(config);
  config = withKioskPackage(config);
  return config;
};
