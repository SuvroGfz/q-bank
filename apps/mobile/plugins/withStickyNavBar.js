const { withMainActivity } = require('expo/config-plugins');

/**
 * Expo config plugin to keep Android's sticky immersive auto-hide for the
 * bottom 3-button / gesture navigation bar when regenerating `android/` via CNG.
 */
module.exports = function withStickyNavBar(config) {
  return withMainActivity(config, (cfg) => {
    let contents = cfg.modResults.contents;

    const imports = [
      'import androidx.core.view.WindowCompat',
      'import androidx.core.view.WindowInsetsCompat',
      'import androidx.core.view.WindowInsetsControllerCompat',
    ];
    for (const imp of imports) {
      if (!contents.includes(imp)) {
        contents = contents.replace(
          'import android.os.Bundle',
          `import android.os.Bundle\n${imp}`
        );
      }
    }

    if (!contents.includes('hideSystemNavigationBar')) {
      contents = contents.replace(
        'super.onCreate(null)',
        'super.onCreate(null)\n    hideSystemNavigationBar()'
      );
      const snippet = `
  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      hideSystemNavigationBar()
    }
  }

  private fun hideSystemNavigationBar() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.navigationBars())
  }
`;
      contents = contents.replace(
        '  override fun getMainComponentName()',
        `${snippet}\n  override fun getMainComponentName()`
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
};
