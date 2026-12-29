package dev.eveningstreet.reader;

import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.IntentCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        turnWith(getResources().getConfiguration());
        registerPlugin(ShellPlugin.class);
        // Coming back to the app shouldn't add the same book again
        boolean again = savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        setIntent(again ? new Intent(Intent.ACTION_MAIN) : asView(getIntent()));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        turnWith(now);
    }

    /** A tablet, or a phone folded open, can be held either way. A phone stays upright. */
    private void turnWith(Configuration now) {
        setRequestedOrientation(now.smallestScreenWidthDp >= 600 ? ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(asView(intent));
    }

    /** A book shared to the app is treated like one opened with it. */
    private static Intent asView(Intent intent) {
        if (!Intent.ACTION_SEND.equals(intent.getAction())) return intent;
        Uri file = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        return file == null ? intent : new Intent(Intent.ACTION_VIEW, file).addFlags(intent.getFlags());
    }
}
