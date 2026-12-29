package dev.eveningstreet.reader;

import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.view.WindowManager;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** What the pages can't do themselves: read a shared file's name, keep the screen on, and know where the clock and the bar below are. */
@CapacitorPlugin(name = "Shell")
public class ShellPlugin extends Plugin {

    private JSObject edges = new JSObject().put("top", 0).put("bottom", 0);

    /** The sky reaches the edges of the screen on every Android version, and the pages keep their text clear of the bars. */
    @Override
    public void load() {
        ViewCompat.setOnApplyWindowInsetsListener(getActivity().getWindow().getDecorView(), (view, in) -> {
            int all = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
            Insets bars = in.getInsets(all);
            boolean typing = in.isVisible(WindowInsetsCompat.Type.ime());
            view.setPadding(0, 0, 0, typing ? in.getInsets(WindowInsetsCompat.Type.ime()).bottom : 0);
            float dp = getContext().getResources().getDisplayMetrics().density;
            edges = new JSObject().put("top", (int) Math.ceil(bars.top / dp)).put("bottom", typing ? 0 : (int) Math.ceil(bars.bottom / dp));
            notifyListeners("edges", edges);
            return new WindowInsetsCompat.Builder(in)
                .setInsets(all, Insets.of(bars.left, bars.top, bars.right, typing ? 0 : bars.bottom))
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .build();
        });
    }

    @PluginMethod
    public void edges(PluginCall call) {
        call.resolve(edges);
    }

    @PluginMethod
    public void name(PluginCall call) {
        String name = "";
        try (Cursor c = getContext().getContentResolver().query(Uri.parse(call.getString("url", "")), new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) name = c.getString(0);
        } catch (Exception e) {
            // Without a name the book is still added
        }
        call.resolve(new JSObject().put("name", name));
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
