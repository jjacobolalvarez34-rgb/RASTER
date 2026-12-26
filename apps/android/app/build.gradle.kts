// RASTER para Android: corre el mismo servidor de RASTER (dist/raster/server.mjs) con
// nodejs-mobile y muestra la pantalla en un WebView a pantalla completa. Ver D-017.
//
// Necesita:
//   - pnpm build en la raíz (deja dist/raster/)
//   - nodejs-mobile para Android descomprimido (bin/<abi>/libnode.so + include/node)
//     en D:/.cache/nodejs-mobile/android, o donde diga -PnodejsMobileDir=...
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val nodejsMobileDir: String =
    (findProperty("nodejsMobileDir") as String?)
        ?: System.getenv("NODEJS_MOBILE_DIR")
        ?: "D:/.cache/nodejs-mobile/android"
val rasterDist = rootProject.file("../../dist/raster")
val generatedAssets = layout.buildDirectory.dir("generated/raster-assets")

android {
    namespace = "com.mamutherd.raster"
    compileSdk = 35
    ndkVersion = "27.2.12479018"

    defaultConfig {
        applicationId = "com.mamutherd.raster"
        minSdk = 24
        targetSdk = 35
        versionCode = 12
        versionName = "0.6.2"
        ndk {
            // 64 bits (celulares y proyectores nuevos), 32 bits (muchos proyectores y TV box), emulador.
            abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64")
        }
        externalNativeBuild {
            cmake {
                arguments += listOf("-DANDROID_STL=c++_shared", "-DNODEJS_MOBILE_DIR=$nodejsMobileDir")
                cppFlags += "-std=c++17"
            }
        }
    }

    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }

    sourceSets["main"].apply {
        jniLibs.srcDir("$nodejsMobileDir/bin")
        assets.srcDir(generatedAssets)
    }

    // Una APK por tipo de procesador (más liviana) y una universal que sirve en todos.
    splits {
        abi {
            isEnable = true
            reset()
            include("arm64-v8a", "armeabi-v7a", "x86_64")
            isUniversalApk = true
        }
    }

    packaging {
        // Las librerías van comprimidas en la APK (libnode pesa ~60 MB por arquitectura).
        jniLibs.useLegacyPackaging = true
    }

    // Firma de Mamut Herd: la llave y su contraseña NO están en el repositorio. Se pasan por
    // variables de entorno (las de .env.local): RASTER_ANDROID_KEYSTORE, RASTER_ANDROID_KEY_ALIAS
    // y RASTER_ANDROID_KEY_PASSWORD. Sin ellas, la APK de "release" se firma con la llave de prueba
    // (sirve para probar, pero no se puede publicar ni actualizar la versión firmada por Mamut Herd).
    val keystorePath = System.getenv("RASTER_ANDROID_KEYSTORE")
    val keystoreFile = keystorePath?.let { file(it) }
    signingConfigs {
        if (keystoreFile != null && keystoreFile.exists()) {
            create("mamut") {
                storeFile = keystoreFile
                storePassword = System.getenv("RASTER_ANDROID_KEY_PASSWORD")
                keyAlias = System.getenv("RASTER_ANDROID_KEY_ALIAS") ?: "mamut-herd"
                keyPassword = System.getenv("RASTER_ANDROID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("mamut") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    // Compila con el JDK que haya (17 o más nuevo) y genera código para Java 17.
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) }
}

// Copia lo compilado de RASTER (servidor + pantalla + control) a los assets de la app. Sync y no
// Copy: borra lo de compilaciones anteriores (con Copy se juntaban archivos viejos en la APK).
val copyRaster by tasks.registering(Sync::class) {
    doFirst {
        check(rasterDist.resolve("server.mjs").exists()) { "Falta dist/raster: corre 'pnpm build' en la raíz primero." }
    }
    from(rasterDist)
    // Arranque para Android: anota errores y no deja que Node cierre la app (node/boot.cjs).
    from(rootProject.file("node/boot.cjs"))
    into(generatedAssets.map { it.dir("raster") })
}
tasks.named("preBuild") { dependsOn(copyRaster) }
