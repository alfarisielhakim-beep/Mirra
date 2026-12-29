import java.lang.reflect.Array;
import java.lang.reflect.Method;

/**
 * Puts an image on the Android clipboard. Runs through app_process as the shell user:
 * CLASSPATH=clip-helper.jar app_process / ClipImage content://media/... image/png
 *
 * Only reflection is used, so building it needs no Android SDK.
 */
public final class ClipImage {
    public static void main(String[] args) throws Exception {
        Class<?> uriClass = Class.forName("android.net.Uri");
        Class<?> itemClass = Class.forName("android.content.ClipData$Item");
        Class<?> clipClass = Class.forName("android.content.ClipData");

        Object uri = uriClass.getMethod("parse", String.class).invoke(null, args[0]);
        Object item = itemClass.getConstructor(uriClass).newInstance(uri);
        Object clip = clipClass
                .getConstructor(CharSequence.class, String[].class, itemClass)
                .newInstance("Mirra", new String[] {args[1]}, item);

        Object binder = Class.forName("android.os.ServiceManager")
                .getMethod("getService", String.class)
                .invoke(null, "clipboard");
        Object clipboard = Class.forName("android.content.IClipboard$Stub")
                .getMethod("asInterface", Class.forName("android.os.IBinder"))
                .invoke(null, binder);

        for (Method method : Class.forName("android.content.IClipboard").getMethods()) {
            if (method.getName().equals("setPrimaryClip")) {
                method.invoke(clipboard, arguments(method.getParameterTypes(), clip));
                System.out.println("clipboard set");
                return;
            }
        }
        throw new NoSuchMethodException("IClipboard.setPrimaryClip");
    }

    /** Newer Android versions append an attribution tag, a user id and a device id. */
    private static Object[] arguments(Class<?>[] types, Object clip) {
        Object[] values = new Object[types.length];
        boolean packageSet = false;
        for (int i = 0; i < types.length; i++) {
            if (types[i].isInstance(clip)) {
                values[i] = clip;
            } else if (types[i] == String.class && !packageSet) {
                values[i] = "com.android.shell";
                packageSet = true;
            } else if (types[i].isPrimitive()) {
                values[i] = Array.get(Array.newInstance(types[i], 1), 0);
            }
        }
        return values;
    }
}
