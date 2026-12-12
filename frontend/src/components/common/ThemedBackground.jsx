import MicroSlats from './MicroSlats';

const THEME_PALETTES = {
  light: {
    color: '#D6CEC0',
    glintColor: '#8C7355',
    backgroundColor: '#F5F2EB',
  },
  dark: {
    color: '#8C7355',
    glintColor: '#F5F2EB',
    backgroundColor: '#161513',
  },
};

/**
 * Renders the interactive WebGL MicroSlats wave background tuned to Vendra's
 * warm alabaster/charcoal/bronze editorial palette.
 */
export default function ThemedBackground({
  variant = 'light',
  className = '',
  style,
}) {
  const palette = THEME_PALETTES[variant] || THEME_PALETTES.light;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`.trim()}
      style={{ width: '100%', height: '100%', position: 'relative', ...style }}
    >
      <MicroSlats
        preset="swell"
        color={palette.color}
        glintColor={palette.glintColor}
        backgroundColor={palette.backgroundColor}
        slatWidth={10}
        slatHeight={25}
        gap={3}
        roundness={0.75}
        interactive
        cursorStrength={1}
        cursorSize={40}
        swirl={0}
        trail={1.4}
        lean={0}
        intro
        scale={1.5}
        speed={0.6}
        direction={250}
        chop={0.55}
        stretch={0}
        glint={0.7}
        contrast={1.25}
        perspective={0.55}
        fog={0.55}
        introDuration={1.5}
        paused={false}
      />
    </div>
  );
}
