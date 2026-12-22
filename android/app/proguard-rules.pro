# The web pages call these methods by name through the JavaScript bridge.
-keepclassmembers class app.maapp.Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
