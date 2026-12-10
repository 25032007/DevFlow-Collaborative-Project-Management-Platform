# Keyboard Shortcuts

DevFlow provides a centralized keyboard shortcut registry and an accessible, searchable help overlay to speed up navigation without interfering with text editing or browser/OS shortcuts.

## Discovering shortcuts

- Click the **Shortcuts `?`** button in the top navigation bar.
- Press `?` anywhere outside an editable input field.

## Available shortcuts

| Shortcut | Action | Category |
| --- | --- | --- |
| `?` | Open the keyboard shortcuts help overlay | General |
| `Escape` | Close the active overlay | General |
| `g` then `h` | Navigate to Home (`/`) | Navigation |
| `g` then `i` | Open the DevFlow GitHub issues page | Navigation |
| `g` then `d` | Navigate to API documentation (`/api-docs`) | Navigation |

## Focus context and safety rules

- **Inputs and editors are protected**: Single-key and chord shortcuts are automatically ignored when focus is inside `<input>`, `<textarea>`, `<select>`, `[contenteditable]`, or ARIA text/search/combobox roles (`Escape` remains active to dismiss open overlays).
- **Browser and OS shortcuts are preserved**: Key combinations using `Ctrl`, `Cmd`/`Meta`, or `Alt` are never intercepted by global single-key/chord shortcuts.
- **Permission-aware**: Registered shortcuts can declare `requiredPermission` so unauthorized actions are hidden and not triggered in the UI (backend authorization remains authoritative).
- **Toggleable**: Users can disable or re-enable global shortcuts at any time using the switch inside the shortcuts overlay; the preference is stored in `localStorage` (`devflow.shortcuts.enabled`).
- **Accessible**: The overlay uses `role="dialog"`, `aria-modal="true"`, focus management, an `aria-live="polite"` announcement region, and screen-reader-friendly spoken key descriptions (e.g. `"G then H"`).
