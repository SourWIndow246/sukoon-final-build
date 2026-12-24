import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';

import { addSomeone, addSomeoneYouLookAfter, startsAChat, tapAFace, thenSukoonAsks, tryAgain } from '../../src/chat/chatCopy';
import { useDb } from '../../src/db/DbProvider';
import type { Member } from '../../src/domain/types';
import { noneYetHint, startChat } from '../../src/history/historyCopy';
import { FamilyBranch } from '../../src/home/FamilyBranch';
import { FirstLeaf } from '../../src/home/FirstLeaf';
import {
  addFirst,
  allCheckins,
  everyoneInFamily,
  firstDayBody,
  firstDayTitle,
  homeDidNotOpen,
  recentTitle,
  whoToday,
} from '../../src/home/homeCopy';
import { HomeTop } from '../../src/home/HomeTop';
import { loadHome, onBranch, type HomeData, type Recent } from '../../src/home/loadHome';
import { RecentRow } from '../../src/home/RecentRow';
import { useLang } from '../../src/i18n';
import { useTheme } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Foliage } from '../../src/ui/art';
import { Button } from '../../src/ui/Button';
import { FaceTile } from '../../src/ui/FaceTile';
import { AddPersonIcon, ChatIcon, FamilyIcon, HistoryIcon, RetryIcon } from '../../src/ui/icons';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { useFocusLoad } from '../../src/ui/useFocusLoad';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

const CROWN = tokens.touch * 3.5;
/** With large text everyone has the whole width, so only the first few are here and the rest a tap away. */
const LARGE_PLACES = 4;

/** Home: who is unwell today, one clear way to start a care chat, and the last few check-ins on a short vine. */
export default function Home() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const lang = useLang();
  const { width } = useWindowDimensions();
  // Read again whenever Home comes back into view: check-ins and people are made on other screens.
  const { data, error, loading, reload } = useFocusLoad(() => loadHome(db), [db]);

  const goAdd = () => once(() => router.push('/member/edit'));
  const goChoose = () => once(() => router.navigate('/(tabs)/chat'));
  const goChat = (member: Member) => once(() => router.push(`/chat/${encodeURIComponent(member.id)}`));
  const goCheckin = ({ checkin, member }: Recent) =>
    once(() => {
      const id = encodeURIComponent(checkin.id);
      // An unfinished one opens its own chat; a finished one is only being looked at again.
      if (checkin.light === null) router.push(`/chat/${encodeURIComponent(member.id)}?checkin=${id}`);
      else router.push(`/result/${id}?from=history`);
    });

  const page = (() => {
    if (data === null) {
      return (
        <>
          {/* No question yet: on the first day there is nobody to ask about. */}
          <HomeTop />
          {error ? (
            <View style={styles.close}>
              <Text accessibilityLiveRegion="polite">{homeDidNotOpen(lang)}</Text>
              <Button label={tryAgain(lang)} icon={RetryIcon} variant="secondary" loading={loading} onPress={reload} />
            </View>
          ) : null}
        </>
      );
    }
    if (data.nobodyYet) {
      return (
        <>
          {/* Its own key, so the lantern is a new one and lights up, not the one from while this was read. */}
          <HomeTop key="first-day" title={firstDayTitle(lang)} play />
          <FirstLeaf onAdd={goAdd} />
          <Text>{firstDayBody(lang)}</Text>
          <Button label={addFirst(lang)} icon={AddPersonIcon} size="large" onPress={goAdd} />
        </>
      );
    }
    return (
      <>
        {data.people.length === 0 ? (
          <>
            <HomeTop title={addSomeoneYouLookAfter(lang)} sub={thenSukoonAsks(lang)} />
            <Button label={addSomeone(lang)} icon={AddPersonIcon} size="large" onPress={goAdd} />
          </>
        ) : (
          <WhoIsUnwell data={data} onOpen={goChat} onChoose={goChoose} onAdd={goAdd} />
        )}
        <View style={styles.close}>
          <Text variant="title" accessibilityRole="header">
            {recentTitle(lang)}
          </Text>
          {data.recent.length === 0 ? (
            <Text muted>{noneYetHint(lang)}</Text>
          ) : (
            <View>
              {data.recent.map((item, index) => (
                <RecentRow
                  key={item.checkin.id}
                  {...item}
                  now={data.readAt}
                  lang={lang}
                  bend={index % 2 === 1}
                  last={index === data.recent.length - 1}
                  onOpen={() => goCheckin(item)}
                />
              ))}
            </View>
          )}
          {data.more ? (
            <Button
              label={allCheckins(lang)}
              icon={HistoryIcon}
              variant="ghost"
              // Its own `at` each time, so History shows everyone even if it was left on one person.
              onPress={() => once(() => router.navigate({ pathname: '/(tabs)/history', params: { memberId: '', at: String(Date.now()) } }))}
            />
          ) : null}
        </View>
      </>
    );
  })();

  return (
    <Screen scroll edges={['top', 'left', 'right']} backdrop={<Foliage variant="crown" width={width} height={CROWN} />}>
      <View style={styles.page}>{page}</View>
    </Screen>
  );
}

type WhoIsUnwellProps = {
  data: HomeData;
  onOpen: (member: Member) => void;
  /** To the Care chat tab, where everyone is. */
  onChoose: () => void;
  onAdd: () => void;
};

/** The question, the family to answer it with, and the one big button. */
function WhoIsUnwell({ data, onOpen, onChoose, onAdd }: WhoIsUnwellProps) {
  const lang = useLang();
  const { largeText } = useTheme();
  const { people } = data;
  const recentIds = data.recent.map(({ member }) => member.id);

  // With one person there is nobody to choose between.
  const start = (
    <Button
      label={startChat(lang)}
      icon={ChatIcon}
      size="large"
      hint={people.length === 1 ? startsAChat(lang) : undefined}
      onPress={people.length === 1 ? () => onOpen(people[0]) : onChoose}
    />
  );

  if (!largeText) {
    return (
      <>
        <HomeTop title={whoToday(lang)} sub={tapAFace(lang)} />
        <FamilyBranch people={people} recentIds={recentIds} lang={lang} onOpen={onOpen} onEveryone={onChoose} onAdd={onAdd} />
        {start}
      </>
    );
  }

  const { members, last } = onBranch(people, recentIds, LARGE_PLACES);
  return (
    <>
      <HomeTop title={whoToday(lang)} />
      {/* Before the faces, which are a long way down the page when each has a row of its own. */}
      {start}
      <View style={styles.close}>
        <Text>{tapAFace(lang)}</Text>
        {members.map((member, index) => (
          <FaceTile key={member.id} member={member} index={index} hint={startsAChat(lang)} onPress={() => onOpen(member)} />
        ))}
        {last === 'everyone' ? (
          <Button label={everyoneInFamily(people.length, lang)} icon={FamilyIcon} variant="secondary" onPress={onChoose} />
        ) : last === 'add' ? (
          <Button label={addSomeone(lang)} icon={AddPersonIcon} variant="secondary" onPress={onAdd} />
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // The tab bar lies over the last of the page.
  page: { gap: tokens.space[4], paddingBottom: tokens.space[2] },
  close: { gap: tokens.space[2] },
});
