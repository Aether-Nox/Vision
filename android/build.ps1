param([switch]$WithML)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$bt=Join-Path $env:ANDROID_HOME 'build-tools/35.0.0'
$api=Join-Path $env:ANDROID_HOME 'platforms/android-35/android.jar'
$jdk=Join-Path $env:JAVA_HOME 'bin'
$env:Path="$jdk;$env:Path"
$dest='android/build'
New-Item -Force -Type Directory "$dest/classes" | Out-Null
if($WithML){node scripts/build.cjs; $web='dist'}else{node scripts/build.cjs --core; $web='core'}
& "$jdk/javac.exe" --release 8 -cp $api -d "$dest/classes" android/Main.java android/AssetServer.java
& "$jdk/jar.exe" cf "$dest/main.jar" -C "$dest/classes" .
& "$bt/d8.bat" --lib $api --min-api 26 --output $dest "$dest/main.jar"
& "$bt/aapt.exe" package -f -M android/AndroidManifest.xml -I $api -S android/res -A $web -F "$dest/raw.apk"
Push-Location $dest
try {
 & "$bt/aapt.exe" add raw.apk classes.dex
 & "$bt/zipalign.exe" -f 4 raw.apk aligned.apk
 if(!(Test-Path debug.jks)){
  & "$jdk/keytool.exe" -genkeypair -keystore debug.jks -alias debug -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Boardline Local Debug'
 }
 & "$bt/apksigner.bat" sign --ks debug.jks --ks-pass pass:android --out "../boardline-$web.apk" aligned.apk
 & "$bt/apksigner.bat" verify --verbose "../boardline-$web.apk"
 Get-Item "../boardline-$web.apk" | Select-Object FullName,Length
} finally {Pop-Location}
