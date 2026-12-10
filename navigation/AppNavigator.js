import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { samePosting } from '../logic/search';
import { submissionFor } from '../logic/submissions';
import ApplicationDetailsScreen from '../screens/ApplicationDetailsScreen';
import ConfirmApplicationScreen from '../screens/ConfirmApplicationScreen';
import Screen from '../components/Screen';
import useCVDocuments from '../logic/useCVDocuments';
import SideMenu from '../components/SideMenu';
import useVacancies from '../logic/useVacancies';
import samples from '../data/samples.json';
import ApplicationTrackerScreen from '../screens/ApplicationTrackerScreen';
import CVDetailsScreen from '../screens/CVDetailsScreen';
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

const { cvs: sampleCVs, applications } = samples;
const jobs = samples.jobs.map(({ daysAgo, ...job }) => ({
  ...job, publishedAt: daysAgo == null ? null : Date.now() - daysAgo * 86400000,
}));
const sampleDrafts = applications.filter((application) => !application.submittedOn);
const sampleSubmissions = applications.filter((application) => application.submittedOn);

export default function AppNavigator() {
  const [routes, setRoutes] = useState([{ page: 'home' }]);
  const [menuOpen, setMenuOpen] = useState(false);
  const swipeStart = useRef(null);
  const route = routes[routes.length - 1];
  const search = useVacancies(route.page === 'search');
  const cvStore = useCVDocuments();
  const cvs = [...cvStore.versions, ...sampleCVs];
  const drafts = [...cvStore.drafts, ...sampleDrafts.filter(item =>
    !cvStore.drafts.some(draft => item.jobId === draft.jobId)
    && !cvStore.submissions.some(entry => item.jobId === entry.jobId))];
  const submissions = [...cvStore.submissions, ...sampleSubmissions.filter(item =>
    !cvStore.submissions.some(entry => item.jobId === entry.jobId))];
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

  function push(page, job) {
    // A refresh must never invalidate a detail screen already being read.
    setRoutes((previous) => [...previous, { page, jobId: job.id, job }]);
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

  function openCV(cvId) {
    setRoutes(previous => [...previous, { page: 'cv-details', cvId }]);
  }

  function editCV(cvId) {
    setRoutes(previous => [...previous, { page: 'cv-edit', cvId }]);
  }

  const openJob = job => push('details', job);
  const openPreparation = value => {
    const vacancy = typeof value === 'string'
      ? cvStore.drafts.find(item => item.jobId === value)?.job || jobs.find(item => item.id === value)
      : value;
    if (vacancy) push('prepare', vacancy);
  };
  const job = route.job;
  const draft = drafts.find(item => item.job ? job && samePosting(item.job, job) : item.jobId === route.jobId);
  const recorded = submissionFor(cvStore.submissions, job);
  const confirmApplication = () => push('confirm-applied', job);
  const openApplication = entry => setRoutes(previous => [...previous, { page: 'application-details', applicationId: entry.jobId }]);
  const activeApplication = cvStore.submissions.find(entry => entry.jobId === route.applicationId);
  const openCVSnapshot = snapshot => setRoutes(previous => [...previous, { page: 'cv-snapshot', snapshot }]);
  const cv = cvs.find(item => item.id === (route.cvId || draft?.cvId));
  const cvReady = cvStore.loadState === 'ready';
  const unavailable = (
    <Screen title={cvStore.loadState === 'loading' ? 'Opening CV drafts…' : 'CV drafts unavailable'}>
      <Text style={ui.body}>{cvStore.loadState === 'loading'
        ? 'Loading your saved data.' : 'Saved CVs could not be read. Reopen the app to try again.'}</Text>
    </Screen>
  );

  let page;
  switch (route.page) {
    case 'search':
      page = <SearchScreen search={search} samples={jobs} openJob={openJob} />;
      break;
    case 'saved':
      page = <SavedJobsScreen search={search} openJob={openJob} />;
      break;
    case 'drafts':
      page = <DraftApplicationsScreen drafts={drafts} jobs={jobs} openPreparation={openPreparation} />;
      break;
    case 'tracker':
      page = <ApplicationTrackerScreen submissions={submissions} jobs={jobs} openApplication={openApplication} />;
      break;
    case 'cvs':
      page = <CVLibraryScreen cvs={cvs} openCV={openCV} newCV={() => editCV()} loadState={cvStore.loadState} />;
      break;
    case 'cv-details':
      page = <CVDetailsScreen key={route.cvId} cv={cv} editCV={editCV} />;
      break;
    case 'application-details':
      page = activeApplication ? <ApplicationDetailsScreen key={activeApplication.jobId} application={activeApplication}
        save={cvStore.updateApplication} openCVSnapshot={openCVSnapshot} /> : unavailable;
      break;
    case 'cv-snapshot':
      page = <CVDetailsScreen cv={route.snapshot} readOnly />;
      break;
    case 'confirm-applied':
      page = cvReady ? <ConfirmApplicationScreen job={job} cv={cv?.sample ? undefined : cv}
        confirm={async vacancy => {
          await cvStore.markApplied(vacancy);
          setRoutes([{ page: 'home' }, { page: 'tracker' }]);
        }} /> : unavailable;
      break;
    case 'cv-edit':
      page = cvReady ? <PrepareApplicationScreen key={route.cvId || 'new'} cv={cv} save={cvStore.save} /> : unavailable;
      break;
    case 'details':
      page = <JobDetailsScreen search={search} job={job} openPreparation={openPreparation}
        onViewSubmission={recorded ? () => openApplication(recorded) : undefined}
        onMarkApplied={cvReady && !recorded && job.sourceUrl ? confirmApplication : undefined} />;
      break;
    case 'prepare':
      page = cvReady ? <PrepareApplicationScreen key={job.id} job={job} draft={draft} cv={cv}
        library={cvStore.versions} save={cvStore.save}
        onMarkApplied={!recorded && job.sourceUrl ? confirmApplication : undefined} /> : unavailable;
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
            currentPage={[...routes].reverse().find(entry => pages.some(item => item.id === entry.page))?.page}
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
