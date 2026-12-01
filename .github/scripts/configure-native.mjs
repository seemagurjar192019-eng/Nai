import fs from 'node:fs';
import path from 'node:path';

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
    throw new Error(`AndroidManifest.xml not found at ${manifestPath}`);
  }

  let xml = fs.readFileSync(manifestPath, 'utf8');

  const permissions = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-permission android:name="android.permission.CAMERA" />',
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

  if (/android:windowSoftInputMode="[^"]*"/.test(xml)) {
    xml = xml.replace(/android:windowSoftInputMode="[^"]*"/, 'android:windowSoftInputMode="adjustPan"');
  } else {
    xml = xml.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:windowSoftInputMode="adjustPan"'
    );
  }

  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log('Patched AndroidManifest.xml.');

  const javaRoot = path.join('android', 'app', 'src', 'main', 'java');
  const findMainActivity = (dir) => {
    if (!fs.existsSync(dir)) return null;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const nested = findMainActivity(full);
        if (nested) return nested;
      } else if (entry.name === 'MainActivity.java') {
        return full;
      }
    }
    return null;
  };

  const mainActivityPath = findMainActivity(javaRoot);
  if (mainActivityPath) {
    const mainActivityCode = [
      'package com.ucred.app;',
      '',
      'import android.graphics.Color;',
      'import android.os.Build;',
      'import android.os.Bundle;',
      'import androidx.core.view.WindowCompat;',
      'import com.getcapacitor.BridgeActivity;',
      '',
      'public class MainActivity extends BridgeActivity {',
      '    @Override',
      '    protected void onCreate(Bundle savedInstanceState) {',
      '        super.onCreate(savedInstanceState);',
      '        if (Build.VERSION.SDK_INT < 35) {',
      '            WindowCompat.setDecorFitsSystemWindows(getWindow(), true);',
      '        }',
      '        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0A0A0A"));',
      '    }',
      '}',
      '',
    ].join('\n');

    fs.writeFileSync(mainActivityPath, mainActivityCode, 'utf8');
    console.log(`Patched ${mainActivityPath}.`);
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
        fs.writeFileSync(plistPath, plist, 'utf8');
        console.log('Patched iOS Info.plist permissions and URL schemes.');
      }
    }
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

  const podfilePath = path.join('ios', 'App', 'Podfile');
  if (fs.existsSync(podfilePath)) {
    let podfile = fs.readFileSync(podfilePath, 'utf8');
    const hook = [
      '  assertDeploymentTarget(installer)',
      '  installer.pods_project.targets.each do |target|',
      '    target.build_configurations.each do |config|',
      "      config.build_settings['CODE_SIGNING_ALLOWED'] = 'NO'",
      "      config.build_settings['CODE_SIGNING_REQUIRED'] = 'NO'",
      "      config.build_settings['EXPANDED_CODE_SIGN_IDENTITY'] = ''",
      '    end',
      '  end',
    ].join('\n');

    if (!podfile.includes("config.build_settings['CODE_SIGNING_ALLOWED'] = 'NO'")) {
      podfile = podfile.replace('  assertDeploymentTarget(installer)', hook);
      fs.writeFileSync(podfilePath, podfile, 'utf8');
      console.log('Patched iOS Podfile to disable code signing on CocoaPods targets.');
    }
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
