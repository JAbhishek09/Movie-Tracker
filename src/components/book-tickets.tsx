import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCity } from '@/features/cinema/api';
import { bookingLinks, cinemaStatus, cityLabel } from '@/features/cinema/cities';
import { CitySheet } from '@/features/cinema/city-sheet';
import type { Details } from '@/features/titles/api';
import { longDate } from '@/features/titles/format';
import { openLink } from '@/lib/open-link';
import { useToast } from '@/lib/toast';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Icon } from './icon';
import { Txt } from './text';

type Site = 'BookMyShow' | 'District';

/** Booking buttons while a movie is in Indian cinemas, or about to be. */
export function BookTickets({ title }: { title: Details }) {
  const status = cinemaStatus(title.cinemaDate);
  const city = useCity();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  if (!status) return null;
  const label = cityLabel(city.data ?? null);
  const open = (site: Site) => void openLink(bookingLinks(city.data ?? null)[site]).catch(() => toast(`Could not open ${site}`));
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Icon name="ticket-confirmation-outline" color={colors.star} />
        <View style={{ flex: 1 }}>
          <Txt variant="heading">{status === 'now' ? 'In cinemas now' : 'Coming to cinemas'}</Txt>
          <Txt variant="small" tone="muted">{status === 'now' ? 'In India since' : 'In India from'} {longDate(title.cinemaDate ?? null)}</Txt>
        </View>
      </View>
      {label ? (
        <>
          <View style={styles.pair}>
            <View style={{ flex: 1 }}><Button label="BookMyShow" onPress={() => open('BookMyShow')} /></View>
            <View style={{ flex: 1 }}><Button label="District" onPress={() => open('District')} /></View>
          </View>
          <Button kind="link" icon="map-marker-outline" label={`${label}. Change city`} onPress={() => setAsking(true)} />
        </>
      ) : <Button icon="map-marker-outline" label="Choose your city to book" disabled={city.isPending} onPress={() => setAsking(true)} />}
      <Txt variant="small" tone="muted">Opens the movies in your city. Kya Dekhu is not connected to these sites. You book and pay there.</Txt>
      {asking && <CitySheet onClose={() => setAsking(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.fill },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pair: { flexDirection: 'row', gap: space.md },
});
