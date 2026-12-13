import { Linking, Text, type TextStyle, type StyleProp } from 'react-native';
import { colors } from '../lib/theme';

const URL = /^(https?:\/\/|www\.)\S+$|^[\w-]+\.(com|net|org|io|gg|me|co|ly|app|xyz|tv)(\/\S*)?$/i;

/** Text where web links (from bios) can be tapped. */
export function Linkified({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={style}>
      {text.split(/(\s+)/).map((p, i) =>
        URL.test(p) ? (
          <Text key={i} style={{ color: colors.accent }} onPress={() => Linking.openURL(p.startsWith('http') ? p : `https://${p}`)}>
            {p}
          </Text>
        ) : (
          p
        )
      )}
    </Text>
  );
}
