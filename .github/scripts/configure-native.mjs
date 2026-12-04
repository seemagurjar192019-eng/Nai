import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const mode = process.argv[2];

function writeStaticNextConfig() {
  const nextConfig = [
    "import type { NextConfig } from 'next';",
    '',
    'const nextConfig: NextConfig = {',
    "  output: 'export',",
    '  trailingSlash: true,',
    '  reactStrictMode: true,',
    '  poweredByHeader: false,',
    '  images: {',
    '    unoptimized: true,',
    '  },',
    "  transpilePackages: ['motion', 'framer-motion'],",
    '  typescript: {',
    '    ignoreBuildErrors: true,',
    '  },',
    '  eslint: {',
    '    ignoreDuringBuilds: true,',
    '  },',
    '};',
    '',
    'export default nextConfig;',
    '',
  ].join('\n');

  fs.writeFileSync('next.config.ts', nextConfig, 'utf8');
  console.log('Configured next.config.ts for static export.');
}

function configureAndroid() {
  const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
  if (!fs.existsSync(manifestPath)) {
    console.log(`AndroidManifest.xml not found at ${manifestPath}. Recreating clean android platform...`);
    fs.rmSync('android', { recursive: true, force: true });
    if (!fs.existsSync('out')) {
      fs.mkdirSync('out', { recursive: true });
    }
    if (!fs.existsSync(path.join('out', 'index.html'))) {
      fs.writeFileSync(path.join('out', 'index.html'), '<!DOCTYPE html><html><body>Ucred</body></html>', 'utf8');
    }
    execSync('npx cap add android', { stdio: 'inherit' });
  }

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`AndroidManifest.xml still not found at ${manifestPath} after running npx cap add android`);
  }

  let xml = fs.readFileSync(manifestPath, 'utf8');

  const permissions = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
  ];

  const features = [
    '<uses-feature android:name="android.hardware.camera" android:required="false" />',
    '<uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />',
    '<uses-feature android:name="android.hardware.microphone" android:required="false" />',
  ];

  for (const tag of [...permissions, ...features]) {
    const match = tag.match(/android:name="([^"]+)"/);
    if (match && !xml.includes(match[1])) {
      xml = xml.replace('</manifest>', `    ${tag}\n</manifest>`);
    }
  }

  const queriesBlock = [
    '    <queries>',
    '        <intent>',
    '            <action android:name="android.intent.action.VIEW" />',
    '            <data android:scheme="https" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.intent.action.VIEW" />',
    '            <data android:scheme="http" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.intent.action.VIEW" />',
    '            <data android:scheme="upi" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.intent.action.DIAL" />',
    '            <data android:scheme="tel" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.intent.action.SENDTO" />',
    '            <data android:scheme="mailto" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.media.action.IMAGE_CAPTURE" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.intent.action.GET_CONTENT" />',
    '        </intent>',
    '        <intent>',
    '            <action android:name="android.intent.action.PICK" />',
    '        </intent>',
    '        <package android:name="com.whatsapp" />',
    '        <package android:name="com.whatsapp.w4b" />',
    '    </queries>',
  ].join('\n');

  if (!xml.includes('<queries>')) {
    xml = xml.replace('</manifest>', `${queriesBlock}\n</manifest>`);
  }

  if (/android:launchMode="[^"]*"/.test(xml)) {
    xml = xml.replace(/android:launchMode="[^"]*"/, 'android:launchMode="singleTask"');
  } else {
    xml = xml.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:launchMode="singleTask"'
    );
  }

  if (/android:windowSoftInputMode="[^"]*"/.test(xml)) {
    xml = xml.replace(/android:windowSoftInputMode="[^"]*"/, 'android:windowSoftInputMode="adjustPan"');
  } else {
    xml = xml.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:windowSoftInputMode="adjustPan"'
    );
  }

  if (!xml.includes('android:scheme="com.ucred.app"')) {
    const oauthIntentFilter = [
      '            <intent-filter>',
      '                <action android:name="android.intent.action.VIEW" />',
      '                <category android:name="android.intent.category.DEFAULT" />',
      '                <category android:name="android.intent.category.BROWSABLE" />',
      '                <data android:scheme="com.ucred.app" />',
      '            </intent-filter>',
      '            <intent-filter android:autoVerify="true">',
      '                <action android:name="android.intent.action.VIEW" />',
      '                <category android:name="android.intent.category.DEFAULT" />',
      '                <category android:name="android.intent.category.BROWSABLE" />',
      '                <data android:scheme="https" android:host="ucred-43cd3.firebaseapp.com" />',
      '                <data android:scheme="https" android:host="ucred-43cd3.web.app" />',
      '            </intent-filter>',
    ].join('\n');
    xml = xml.replace('</activity>', `${oauthIntentFilter}\n        </activity>`);
  }

  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log('Patched AndroidManifest.xml with permissions, queries, and OAuth deep link.');

  const javaRoot = path.join('android', 'app', 'src', 'main', 'java');
  const findMainActivity = (dir) => {
    if (!fs.existsSync(dir)) return null;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const nested = findMainActivity(full);
        if (nested) return nested;
      } else if (entry.name === 'MainActivity.java' || entry.name === 'MainActivity.kt') {
        return full;
      }
    }
    return null;
  };

  let mainActivityPath = findMainActivity(javaRoot);
  if (!mainActivityPath) {
    const pkgDir = path.join(javaRoot, 'com', 'ucred', 'app');
    fs.mkdirSync(pkgDir, { recursive: true });
    mainActivityPath = path.join(pkgDir, 'MainActivity.java');
  } else if (mainActivityPath.endsWith('.kt')) {
    fs.rmSync(mainActivityPath, { force: true });
    mainActivityPath = path.join(path.dirname(mainActivityPath), 'MainActivity.java');
  }

  if (mainActivityPath) {
    const mainActivityCode = [
      'package com.ucred.app;',
      '',
      'import android.Manifest;',
      'import android.content.Intent;',
      'import android.content.pm.PackageManager;',
      'import android.graphics.Color;',
      'import android.os.Build;',
      'import android.os.Bundle;',
      'import android.util.Log;',
      'import android.webkit.PermissionRequest;',
      'import android.webkit.WebSettings;',
      'import androidx.annotation.NonNull;',
      'import androidx.core.app.ActivityCompat;',
      'import androidx.core.content.ContextCompat;',
      'import androidx.core.view.WindowCompat;',
      'import com.getcapacitor.BridgeActivity;',
      'import com.getcapacitor.BridgeWebChromeClient;',
      'import com.getcapacitor.Plugin;',
      'import com.getcapacitor.PluginHandle;',
      'import ee.forgr.capacitor.social.login.GoogleProvider;',
      'import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;',
      'import ee.forgr.capacitor.social.login.SocialLoginPlugin;',
      'import java.util.ArrayList;',
      'import java.util.List;',
      '',
      'public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {',
      '    private static final int WEB_MEDIA_PERMISSION_CODE = 4201;',
      '    private PermissionRequest pendingWebPermissionRequest;',
      '',
      '    @Override',
      '    protected void onCreate(Bundle savedInstanceState) {',
      '        super.onCreate(savedInstanceState);',
      '        if (Build.VERSION.SDK_INT < 35) {',
      '            WindowCompat.setDecorFitsSystemWindows(getWindow(), true);',
      '        }',
      '        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0A0A0A"));',
      '        configureWebViewPermissions();',
      '    }',
      '',
      '    @Override',
      '    public void onActivityResult(int requestCode, int resultCode, Intent data) {',
      '        super.onActivityResult(requestCode, resultCode, data);',
      '',
      '        if (requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN && requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX) {',
      '            PluginHandle pluginHandle = getBridge() != null ? getBridge().getPlugin("SocialLogin") : null;',
      '            if (pluginHandle == null) {',
      '                Log.i("Google Activity Result", "SocialLogin login handle is null");',
      '                return;',
      '            }',
      '            Plugin plugin = pluginHandle.getInstance();',
      '            if (!(plugin instanceof SocialLoginPlugin)) {',
      '                Log.i("Google Activity Result", "SocialLogin plugin instance is not SocialLoginPlugin");',
      '                return;',
      '            }',
      '            ((SocialLoginPlugin) plugin).handleGoogleLoginIntent(requestCode, data);',
      '        }',
      '    }',
      '',
      '    @Override',
      '    public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {',
      '        // Required by @capgo/capacitor-social-login to enable Google Drive appDataFolder scope consent',
      '    }',
      '',
      '    private void configureWebViewPermissions() {',
      '        if (getBridge() == null || getBridge().getWebView() == null) return;',
      '        WebSettings settings = getBridge().getWebView().getSettings();',
      '        settings.setDomStorageEnabled(true);',
      '        settings.setJavaScriptEnabled(true);',
      '        settings.setMediaPlaybackRequiresUserGesture(false);',
      '        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {',
      '            @Override',
      '            public void onPermissionRequest(final PermissionRequest request) {',
      '                runOnUiThread(() -> handleWebPermissionRequest(request));',
      '            }',
      '        });',
      '    }',
      '',
      '    private void handleWebPermissionRequest(PermissionRequest request) {',
      '        List<String> needed = new ArrayList<>();',
      '        for (String res : request.getResources()) {',
      '            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {',
      '                if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {',
      '                    needed.add(Manifest.permission.RECORD_AUDIO);',
      '                }',
      '            } else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {',
      '                if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {',
      '                    needed.add(Manifest.permission.CAMERA);',
      '                }',
      '            }',
      '        }',
      '        if (needed.isEmpty()) {',
      '            request.grant(request.getResources());',
      '        } else {',
      '            if (pendingWebPermissionRequest != null) {',
      '                try { pendingWebPermissionRequest.deny(); } catch (Exception ignored) {}',
      '            }',
      '            pendingWebPermissionRequest = request;',
      '            ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), WEB_MEDIA_PERMISSION_CODE);',
      '        }',
      '    }',
      '',
      '    @Override',
      '    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {',
      '        super.onRequestPermissionsResult(requestCode, permissions, grantResults);',
      '        if (requestCode == WEB_MEDIA_PERMISSION_CODE && pendingWebPermissionRequest != null) {',
      '            boolean allGranted = grantResults.length > 0;',
      '            for (int r : grantResults) {',
      '                if (r != PackageManager.PERMISSION_GRANTED) {',
      '                    allGranted = false;',
      '                    break;',
      '                }',
      '            }',
      '            try {',
      '                if (allGranted) {',
      '                    pendingWebPermissionRequest.grant(pendingWebPermissionRequest.getResources());',
      '                } else {',
      '                    pendingWebPermissionRequest.deny();',
      '                }',
      '            } catch (Exception ignored) {}',
      '            pendingWebPermissionRequest = null;',
      '        }',
      '    }',
      '}',
      '',
    ].join('\n');

    fs.writeFileSync(mainActivityPath, mainActivityCode, 'utf8');
    console.log(`Patched ${mainActivityPath} with WebView mic/camera permission bridge.`);
  }

  // 1. Root build.gradle
  const rootGradlePath = path.join('android', 'build.gradle');
  if (fs.existsSync(rootGradlePath)) {
    let rootGradle = fs.readFileSync(rootGradlePath, 'utf8');
    if (!rootGradle.includes('com.google.gms:google-services')) {
      rootGradle = rootGradle.replace(
        /dependencies\s*\{/,
        "dependencies {\n        classpath 'com.google.gms:google-services:4.4.4'"
      );
      fs.writeFileSync(rootGradlePath, rootGradle, 'utf8');
      console.log('Patched android/build.gradle with google-services classpath.');
    }
  }

  // 2. App build.gradle
  const appGradlePath = path.join('android', 'app', 'build.gradle');
  if (fs.existsSync(appGradlePath)) {
    let appGradle = fs.readFileSync(appGradlePath, 'utf8');
    if (!appGradle.includes('signingConfigs {')) {
      const signingBlock = [
        '    signingConfigs {',
        '        release {',
        '            storeFile file("release.jks")',
        '            storePassword System.getenv("KEYSTORE_PASSWORD") ?: "ucred123456"',
        '            keyAlias System.getenv("KEY_ALIAS") ?: "ucred"',
        '            keyPassword System.getenv("KEYSTORE_PASSWORD") ?: "ucred123456"',
        '        }',
        '    }',
      ].join('\n');
      appGradle = appGradle.replace('buildTypes {', `${signingBlock}\n    buildTypes {`);
    }

    if (!appGradle.includes('signingConfig signingConfigs.release')) {
      appGradle = appGradle.replace(
        /buildTypes\s*\{\s*release\s*\{([^}]+)\}/,
        (match) => {
          if (match.includes('signingConfig')) return match;
          return match.replace(
            'minifyEnabled false',
            'minifyEnabled false\n            signingConfig signingConfigs.release'
          );
        }
      );
    }

    if (!appGradle.includes("apply plugin: 'com.google.gms.google-services'")) {
      appGradle += [
        '\ntry {',
        "    def servicesJSON = file('google-services.json')",
        '    if (servicesJSON.text) {',
        "        apply plugin: 'com.google.gms.google-services'",
        '    }',
        '} catch(Exception e) {',
        '    logger.info("google-services.json not found")',
        '}\n',
      ].join('\n');
    }

    fs.writeFileSync(appGradlePath, appGradle, 'utf8');
    console.log('Patched android/app/build.gradle with signingConfig and Google Services.');
  }

  // 3. Strings.xml
  const stringsPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
  if (fs.existsSync(stringsPath)) {
    let stringsXml = fs.readFileSync(stringsPath, 'utf8');
    if (!stringsXml.includes('server_client_id')) {
      stringsXml = stringsXml.replace(
        '</resources>',
        '    <string name="server_client_id">888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com</string>\n    <string name="default_web_client_id">888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com</string>\n</resources>'
      );
      fs.writeFileSync(stringsPath, stringsXml, 'utf8');
      console.log('Patched strings.xml with Google Web Client ID.');
    }
  } else {
    fs.mkdirSync(path.dirname(stringsPath), { recursive: true });
    fs.writeFileSync(
      stringsPath,
      `<?xml version='1.0' encoding='utf-8'?>\n<resources>\n    <string name="app_name">Ucred</string>\n    <string name="title_activity_main">Ucred</string>\n    <string name="package_name">com.ucred.app</string>\n    <string name="custom_url_scheme">com.ucred.app</string>\n    <string name="server_client_id">888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com</string>\n    <string name="default_web_client_id">888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com</string>\n</resources>\n`,
      'utf8'
    );
    console.log('Created strings.xml with Google Web Client ID.');
  }

  // 4. Default google-services.json fallback
  const gsPath = path.join('android', 'app', 'google-services.json');
  if (!fs.existsSync(gsPath)) {
    const defaultGoogleServices = {
      project_info: {
        project_number: '888412820160',
        project_id: 'ucred-43cd3',
        storage_bucket: 'ucred-43cd3.firebasestorage.app',
      },
      client: [
        {
          client_info: {
            mobilesdk_app_id: '1:888412820160:android:c8173832dc52d076f1d325',
            android_client_info: { package_name: 'com.ucred.app' },
          },
          oauth_client: [
            { client_id: '888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com', client_type: 3 },
          ],
          api_key: [{ current_key: 'AIzaSyAuyYdiSedfkhNjtWVnmKF3-S0pVNDS8x0' }],
          services: {
            appinvite_service: {
              other_platform_oauth_client: [
                { client_id: '888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com', client_type: 3 },
              ],
            },
          },
        },
      ],
      configuration_version: '1',
    };
    fs.writeFileSync(gsPath, JSON.stringify(defaultGoogleServices, null, 2), 'utf8');
    console.log('Generated fallback android/app/google-services.json');
  }
}

function configureIos() {
  const plistPath = path.join('ios', 'App', 'App', 'Info.plist');
  if (fs.existsSync(plistPath)) {
    let plist = fs.readFileSync(plistPath, 'utf8');
    const plistEntries = [
      '    <key>NSCameraUsageDescription</key>',
      '    <string>Scan bills, mandi parchis, and receipts</string>',
      '    <key>NSMicrophoneUsageDescription</key>',
      '    <string>Record voice entries in Hindi, Hinglish, and English</string>',
      '    <key>NSSpeechRecognitionUsageDescription</key>',
      '    <string>Convert spoken Hinglish and Hindi entries into khata records</string>',
      '    <key>NSPhotoLibraryUsageDescription</key>',
      '    <string>Select receipt and bill photos</string>',
      '    <key>NSPhotoLibraryAddUsageDescription</key>',
      '    <string>Save hisaab slips and statements</string>',
      '    <key>ITSAppUsesNonExemptEncryption</key>',
      '    <false/>',
      '    <key>LSApplicationQueriesSchemes</key>',
      '    <array>',
      '        <string>whatsapp</string>',
      '        <string>upi</string>',
      '        <string>tez</string>',
      '        <string>phonepe</string>',
      '        <string>paytmmp</string>',
      '        <string>bhim</string>',
      '    </array>',
    ].join('\n');

    if (!plist.includes('NSCameraUsageDescription')) {
      const idx = plist.lastIndexOf('</dict>');
      if (idx !== -1) {
        plist = `${plist.slice(0, idx)}${plistEntries}\n${plist.slice(idx)}`;
      }
    }

    if (!plist.includes('<string>com.ucred.app</string>')) {
      const urlTypesEntry = [
        '    <key>CFBundleURLTypes</key>',
        '    <array>',
        '        <dict>',
        '            <key>CFBundleURLName</key>',
        '            <string>com.ucred.app</string>',
        '            <key>CFBundleURLSchemes</key>',
        '            <array>',
        '                <string>com.ucred.app</string>',
        '            </array>',
        '        </dict>',
        '    </array>',
      ].join('\n');
      const idx = plist.lastIndexOf('</dict>');
      if (idx !== -1) {
        plist = `${plist.slice(0, idx)}${urlTypesEntry}\n${plist.slice(idx)}`;
      }
    }

    fs.writeFileSync(plistPath, plist, 'utf8');
    console.log('Patched iOS Info.plist permissions, URL schemes, and OAuth callback URI.');
  }

  const pbxPath = path.join('ios', 'App', 'App.xcodeproj', 'project.pbxproj');
  if (fs.existsSync(pbxPath)) {
    let pbx = fs.readFileSync(pbxPath, 'utf8');
    pbx = pbx
      .replaceAll('CODE_SIGN_IDENTITY = "iPhone Developer";', 'CODE_SIGN_IDENTITY = "";')
      .replaceAll('CODE_SIGN_IDENTITY = "Apple Development";', 'CODE_SIGN_IDENTITY = "";')
      .replaceAll('CODE_SIGNING_REQUIRED = YES;', 'CODE_SIGNING_REQUIRED = NO;')
      .replaceAll('CODE_SIGN_STYLE = Automatic;', 'CODE_SIGN_STYLE = Manual;');

    if (!pbx.includes('CODE_SIGNING_ALLOWED = NO;')) {
      pbx = pbx.replaceAll(
        'IPHONEOS_DEPLOYMENT_TARGET = 15.0;',
        'IPHONEOS_DEPLOYMENT_TARGET = 15.0;\n\t\t\t\tCODE_SIGNING_ALLOWED = NO;\n\t\t\t\tCODE_SIGNING_REQUIRED = NO;\n\t\t\t\tDEVELOPMENT_TEAM = "";'
      );
    }

    fs.writeFileSync(pbxPath, pbx, 'utf8');
    console.log('Patched iOS project.pbxproj for unsigned CI build.');
  }
}

if (mode === 'static-config') {
  writeStaticNextConfig();
} else if (mode === 'android') {
  configureAndroid();
} else if (mode === 'ios') {
  configureIos();
} else {
  console.error(`Unknown mode: ${mode}`);
  process.exit(1);
}
