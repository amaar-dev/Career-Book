import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import SideMenu from '../components/SideMenu';
import samples from '../data/samples.json';
import ApplicationTrackerScreen from '../screens/ApplicationTrackerScreen';
import CVLibraryScreen from '../screens/CVLibraryScreen';
import DraftApplicationsScreen from '../screens/DraftApplicationsScreen';
import HomeScreen from '../screens/HomeScreen';
import JobDetailsScreen from '../screens/JobDetailsScreen';
import PrepareApplicationScreen from '../screens/PrepareApplicationScreen';
import SavedJobsScreen from '../screens/SavedJobsScreen';
import SearchScreen from '../screens/SearchScreen';
import { colors, ui } from '../theme';

const pages = [
  { id: 'home', label: 'Home' },
  { id: 'search', label: 'Search' },
  { id: 'saved', label: 'Saved Jobs' },
  { id: 'drafts', label: 'Draft Applications' },
  { id: 'tracker', label: 'Application Tracker' },
  { id: 'cvs', label: 'CV Library' },
];

const { jobs, cvs, applications } = samples;
const drafts = applications.filter((application) => !application.submittedOn);
const submissions = applications.filter((application) => application.submittedOn);

export default function AppNavigator() {
  const [routes, setRoutes] = useState([{ page: 'home' }]);
  const [menuOpen, setMenuOpen] = useState(false);
  const swipeStart = useRef(null);
  const route = routes[routes.length - 1];
  const canGoBack = routes.length > 1;
  const supportsSwipeBack = Platform.OS === 'ios' || Platform.OS === 'web';

  function navigate(page) {
    setRoutes((previous) => {
      if (page === 'home') return [{ page }];
      if (previous[previous.length - 1].page === page) return previous;
      return [...previous, { page }];
    });
    setMenuOpen(false);
  }

  function push(page, jobId) {
    setRoutes((previous) => [...previous, { page, jobId }]);
  }

  const goBack = useCallback(() => {
    setMenuOpen(false);
    setRoutes((previous) => previous.length > 1 ? previous.slice(0, -1) : previous);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menuOpen) {
        setMenuOpen(false);
        return true;
      }
      if (canGoBack) {
        goBack();
        return true;
      }
      return false;
    });

    return () => subscription.remove();
  }, [canGoBack, goBack, menuOpen]);

  function startSwipe(event) {
    const touch = event.nativeEvent.touches[0];
    swipeStart.current = event.nativeEvent.touches.length === 1 && touch.pageX <= 24 ? touch : null;
  }

  function finishSwipe(event) {
    const start = swipeStart.current;
    swipeStart.current = null;
    const end = event.nativeEvent.changedTouches[0];
    if (start && end && end.pageX - start.pageX >= 64 && Math.abs(end.pageY - start.pageY) <= 40) {
      goBack();
    }
  }

  const openJob = (jobId) => push('details', jobId);
  const openPreparation = (jobId) => push('prepare', jobId);
  const job = jobs.find((item) => item.id === route.jobId);
  const draft = drafts.find((item) => item.jobId === route.jobId);
  const cv = cvs.find((item) => item.id === draft?.cvId);

  let page;
  switch (route.page) {
    case 'search':
      page = <SearchScreen jobs={jobs} openJob={openJob} />;
      break;
    case 'saved':
      page = <SavedJobsScreen jobs={jobs} openJob={openJob} />;
      break;
    case 'drafts':
      page = <DraftApplicationsScreen drafts={drafts} jobs={jobs} openPreparation={openPreparation} />;
      break;
    case 'tracker':
      page = <ApplicationTrackerScreen submissions={submissions} jobs={jobs} />;
      break;
    case 'cvs':
      page = <CVLibraryScreen cvs={cvs} />;
      break;
    case 'details':
      page = <JobDetailsScreen job={job} openPreparation={openPreparation} />;
      break;
    case 'prepare':
      page = <PrepareApplicationScreen job={job} draft={draft} cv={cv} />;
      break;
    default:
      page = <HomeScreen navigate={navigate} />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={menuOpen ? 'Close menu' : 'Open menu'}
          accessibilityState={{ expanded: menuOpen }}
          onPress={() => setMenuOpen((open) => !open)}
          style={styles.menuButton}
        >
          <View style={styles.menuLine} />
          <View style={styles.menuLine} />
          <View style={styles.menuLine} />
        </Pressable>
        <Text style={styles.brand}>Career Book</Text>
        {canGoBack && (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={styles.back}>
            <Text style={ui.strong}>‹ Back</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.body}>
        <View
          style={[styles.body, Platform.OS === 'web' && canGoBack && styles.webSwipe]}
          pointerEvents={menuOpen ? 'none' : 'auto'}
          importantForAccessibility={menuOpen ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={menuOpen}
          onTouchStart={supportsSwipeBack && canGoBack && !menuOpen ? startSwipe : undefined}
          onTouchEnd={supportsSwipeBack && canGoBack && !menuOpen ? finishSwipe : undefined}
          onTouchCancel={() => { swipeStart.current = null; }}
        >
          {page}
        </View>
        {menuOpen && (
          <SideMenu
            pages={pages}
            currentPage={[...routes].reverse().find((entry) => !entry.jobId)?.page}
            onNavigate={navigate}
            onDismiss={() => setMenuOpen(false)}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  body: { flex: 1, minHeight: 0, position: 'relative' },
  webSwipe: { touchAction: 'pan-y pinch-zoom' },
  header: {
    ...ui.row,
    minHeight: 57,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  menuButton: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 4 },
  menuLine: { width: 21, height: 2, borderRadius: 2, backgroundColor: colors.orange },
  brand: { ...ui.strong, color: colors.orange, flex: 1 },
  back: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 10 },
});
