# Icons

Place your icon images here:

- `icon16.png` - 16x16 pixels
- `icon48.png` - 48x48 pixels
- `icon128.png` - 128x128 pixels

You can create these icons using any image editor. For now, you can use placeholder images or create simple colored squares as icons.

To generate icons quickly, you can use online tools like:

- https://www.favicon-generator.org/
- https://realfavicongenerator.net/

Or use ImageMagick:

```bash
# Create simple placeholder icons
convert -size 16x16 xc:#667eea icon16.png
convert -size 48x48 xc:#667eea icon48.png
convert -size 128x128 xc:#667eea icon128.png
```
