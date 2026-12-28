import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, View } from 'react-native';

import { countryName, offerKinds, useAvailability, useMyServices } from '@/features/services/api';
import type { Service, Summary } from '@/features/titles/api';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Icon } from './icon';
import { ErrorState, Loading } from './state-view';
import { Txt } from './text';
import { imageUrl } from './titles';

export function ServiceLogo({ service, size = 28 }: { service: Service; size?: number }) {
  return (
    <View style={[styles.logo, { width: size, height: size }]}>
      {service.logoPath && <Image source={{ uri: imageUrl(service.logoPath, 'w92') }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />}
    </View>
  );
}

/** TMDB requires this wherever its streaming data appears. */
export const JustWatchCredit = () => <Txt variant="small" tone="muted">Streaming data from JustWatch</Txt>;

export function WhereToWatch({ title }: { title: Summary }) {
  const mine = useMyServices();
  const country = mine.data?.country;
  const query = useAvailability(country, [title.id]);
  const found = query.data?.[0];
  const services = (country && mine.data?.services[country]) || [];
  const retry = () => void (mine.isError ? mine.refetch() : query.refetch());

  return (
    <View style={styles.card}>
      <Txt variant="heading">Where to watch{country ? ` in ${countryName(country)}` : ''}</Txt>
      {mine.isError || query.isError ? <ErrorState error={mine.error ?? query.error} onRetry={retry} />
        : !found ? (query.isSuccess ? <Txt tone="muted">Not checked yet.</Txt> : <Loading />)
          : found.offers === null ? <Button kind="outline" icon="refresh" label="Could not check. Try again" onPress={retry} />
            : found.offers.length === 0 ? <Txt tone="muted">Not on any streaming, rental or purchase service here right now.</Txt>
              : offerKinds.map((kind) => {
                const offers = found.offers?.filter((o) => o.kind === kind.value) ?? [];
                return offers.length > 0 && (
                  <View key={kind.value} style={{ gap: 6 }}>
                    <Txt variant="small" tone="muted">{kind.label}</Txt>
                    <View style={styles.wrap}>
                      {offers.map((offer) => {
                        const have = services.includes(offer.id) && (kind.value === 'stream' || kind.value === 'free');
                        return (
                          <View key={offer.id} accessible accessibilityLabel={have ? `${offer.name}, one of your services` : offer.name}
                            style={[styles.service, have && styles.have]}>
                            <ServiceLogo service={offer} />
                            <Txt variant="small">{offer.name}</Txt>
                            {have && <Icon name="check" size={16} color={colors.accentText} />}
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
      <JustWatchCredit />
      <View style={styles.wrap}>
        {found?.link && <Button kind="outline" icon="open-in-new" label="See links" onPress={() => void WebBrowser.openBrowserAsync(found.link ?? '')} />}
        <Button kind="outline" icon="television-play" label="My services" onPress={() => router.push('/services')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  service: {
    minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 6, paddingRight: space.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.raised,
  },
  have: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  logo: { borderRadius: 6, overflow: 'hidden', backgroundColor: colors.border },
});
