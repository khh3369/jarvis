plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.pickle.jarvis"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.pickle.jarvis"
        minSdk = 26
        targetSdk = 34
        versionCode = 14
        versionName = "1.6.4"
    }

    /* v1.6.4 — Play 프로텍트가 막지 않는 정식(Release) 서명.
       키스토어와 비밀번호는 저장소에 넣지 않고, 빌드할 때 환경변수로만 받습니다.
         JARVIS_KEYSTORE / JARVIS_STORE_PASSWORD / JARVIS_KEY_ALIAS / JARVIS_KEY_PASSWORD
       환경변수가 없으면 Release 빌드는 서명 없이(assembleRelease-unsigned) 만들어집니다. */
    signingConfigs {
        create("release") {
            val ksPath = System.getenv("JARVIS_KEYSTORE")
            val ksAlias = System.getenv("JARVIS_KEY_ALIAS") ?: "jarvis"
            val ksPass = System.getenv("JARVIS_STORE_PASSWORD")
            val keyPass = System.getenv("JARVIS_KEY_PASSWORD")
            if (!ksPath.isNullOrBlank() && !ksPass.isNullOrBlank()) {
                storeFile = file(ksPath)
                storePassword = ksPass
                keyAlias = ksAlias
                keyPassword = keyPass ?: ksPass
                /* v1(JAR) + v2 를 함께 서명해 어떤 설치 도구에서도 '서명됨'으로 보이게 합니다 */
                enableV1Signing = true
                enableV2Signing = true
                enableV4Signing = false
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
            applicationIdSuffix = ""
        }
        release {
            /* v1.6.4 — 디버그 플래그 없이(debuggable=false) 서명된 APK */
            isDebuggable = false
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val ks = System.getenv("JARVIS_KEYSTORE")
            if (!ks.isNullOrBlank() && !System.getenv("JARVIS_STORE_PASSWORD").isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
        freeCompilerArgs += listOf("-Xjvm-default=all")
    }

    buildFeatures {
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.1")
    /* v1.6.3 — 앱을 닫아도 지식 도서관을 받아 오는 백그라운드 스케줄러 */
    implementation("androidx.work:work-runtime-ktx:2.9.0")
}
