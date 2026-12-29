import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, View } from 'react-native';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { colors, radius, space } from '@/theme';

export default function About() {
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="About" />}>
      <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.lg }}>
        <Brand large />
        <Txt tone="muted">Version {Constants.expoConfig?.version}</Txt>
      </View>
      <Txt>Keep track of what you watch and share recommendations with friends you trust.</Txt>
      <View style={styles.card}>
        <Txt variant="heading">Movie and TV data</Txt>
        <Txt>This product uses the TMDB API but is not endorsed or certified by TMDB.</Txt>
        <Button kind="outline" icon="open-in-new" label="Visit TMDB" onPress={() => void WebBrowser.openBrowserAsync('https://www.themoviedb.org')} />
        <Txt>Where-to-watch information is provided by JustWatch.</Txt>
        <Button kind="outline" icon="open-in-new" label="Visit JustWatch" onPress={() => void WebBrowser.openBrowserAsync('https://www.justwatch.com')} />
        <Txt>Direct links to titles: streaming availability information is provided by Streaming Availability API by Movie of the Night.</Txt>
        <Button kind="outline" icon="open-in-new" label="Visit Streaming Availability API" onPress={() => void WebBrowser.openBrowserAsync('https://www.movieofthenight.com/about/api')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
});
