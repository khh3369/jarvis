# WebView JS 인터페이스는 이름이 유지되어야 합니다.
-keepclassmembers class com.pickle.jarvis.MainActivity$Bridge {
    public *;
}
-keepattributes JavascriptInterface
