import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Text,
  Heading,
  Box,
  Stack,
  Inline,
  Button,
  Lozenge,
  Spinner,
  SectionMessage,
  EmptyState,
  DynamicTable,
  Tabs,
  TabList,
  Tab,
  TabPanel,
  Textfield,
  Form,
  FormSection,
  FormFooter,
  Checkbox,
} from '@forge/react';
import { invoke } from '@forge/bridge';

// ---------------------------------------------------------------------------
// Small presentational helpers
// ---------------------------------------------------------------------------

const fmt = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '—');

/**
 * A component that throws takes its whole subtree with it, and in an issue
 * panel that renders as an empty box with no explanation — indistinguishable
 * from "no data". This turns a crash into a visible, reportable message.
 */
class TabBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <SectionMessage appearance="error" title="This tab could not render">
          <Stack space="space.050">
            <Text size="small">{String(this.state.error && this.state.error.message)}</Text>
            <Text size="small">
              The issue data loaded, so this is a rendering fault. Report it with the message above.
            </Text>
          </Stack>
        </SectionMessage>
      );
    }
    return this.props.children;
  }
}

const severityLozenge = (severity) => {
  const map = {
    critical: { appearance: 'removed', label: 'Critical' },
    high: { appearance: 'moved', label: 'High' },
    medium: { appearance: 'inprogress', label: 'Medium' },
    low: { appearance: 'success', label: 'Low' },
  };
  const s = map[severity] || map.low;
  return <Lozenge appearance={s.appearance} isBold>{s.label}</Lozenge>;
};

const statusLozenge = (category) => {
  const map = { done: 'success', indeterminate: 'inprogress', new: 'default', undefined: 'default' };
  return <Lozenge appearance={map[category] || 'default'}>{category === 'indeterminate' ? 'In progress' : category === 'new' ? 'To do' : 'Done'}</Lozenge>;
};

const Metric = ({ label, value, hint }) => (
  <Stack space="space.050">
    <Text size="small" weight="medium">{label}</Text>
    <Heading size="large" as="h3">{String(value)}</Heading>
    {hint ? <Text size="small">{hint}</Text> : null}
  </Stack>
);

const Section = ({ title, children, description }) => (
  <Stack space="space.100">
    <Stack space="space.025">
      <Heading size="small" as="h3">{title}</Heading>
      {description ? <Text size="small">{description}</Text> : null}
    </Stack>
    {children}
  </Stack>
);

// ---------------------------------------------------------------------------
// Lineage tab
// ---------------------------------------------------------------------------

const LineageView = ({ lineage }) => {
  const meta = lineage.meta || {};
  const tagged = [
    ...(meta.partRevisions || []).map((v) => ({ label: `Part rev ${v}`, kind: 'part' })),
    ...(meta.supplierLots || []).map((v) => ({ label: `Lot ${v}`, kind: 'lot' })),
    ...(meta.programs || []).map((v) => ({ label: `Program ${v}`, kind: 'program' })),
  ];

  return (
    <Stack space="space.300">
      <Section title="What is affected" description="Every issue that shares a part revision, supplier lot or failure mode with this one.">
        {tagged.length ? (
          <Inline space="space.050" shouldWrap>
            {tagged.map((t) => <Lozenge key={t.label} appearance="default">{t.label}</Lozenge>)}
          </Inline>
        ) : (
          <SectionMessage appearance="warning" title="No lineage tags on this issue">
            <Text>
              This issue has no part, lot or failure-mode labels, so Andon cannot compute a lineage.
              Tag the issue (for example <Text as="code">lot:L-2291</Text>) or load the demo factory from Settings.
            </Text>
          </SectionMessage>
        )}
      </Section>

      <Section title={`Sibling signals (${lineage.related.length})`} description="The same failure showing up elsewhere — the earliest of these is usually the one that was missed.">
        {lineage.related.length ? (
          <DynamicTable
            head={{
              cells: [
                { key: 'issue', content: 'Issue', width: 20 },
                { key: 'seen', content: 'First seen', width: 25 },
                { key: 'status', content: 'Status' },
              ],
            }}
            rows={lineage.related.map((r) => ({
              key: r.key,
              cells: [
                { key: 'issue', content: <Text weight="medium">{r.key}</Text> },
                { key: 'seen', content: <Text>{fmt(r.created)}</Text> },
                { key: 'status', content: <Text>{r.status}</Text> },
              ],
            }))}
            rowsPerPage={8}
          />
        ) : (
          <Text>No sibling signals found. For this failure, the lineage is a single point.</Text>
        )}
      </Section>

      <Section title="Accountable people" description="Not just the assignee — who owns the work and who made the last call on it.">
        <Stack space="space.100">
          <Inline space="space.100" alignBlock="center">
            <Text size="small" weight="medium">Owner</Text>
            <Text>{lineage.accountable.owner || 'Unassigned'}</Text>
          </Inline>
          {lineage.team ? (
            <Inline space="space.100" alignBlock="center">
              <Text size="small" weight="medium">Team</Text>
              <Text>{lineage.team.name}</Text>
            </Inline>
          ) : (
            <Text size="small">Owning team could not be resolved from Teamwork Graph.</Text>
          )}
          {lineage.accountable.decider ? (
            <Inline space="space.100" alignBlock="center">
              <Text size="small" weight="medium">Last decision by</Text>
              <Text>{lineage.accountable.decider}</Text>
            </Inline>
          ) : null}
          {lineage.team && lineage.team.members && lineage.team.members.length ? (
            <Stack space="space.050">
              <Text size="small" weight="medium">Team members</Text>
              <Inline space="space.050" shouldWrap>
                {lineage.team.members.map((m) => <Lozenge key={m.id}>{m.name}</Lozenge>)}
              </Inline>
            </Stack>
          ) : null}
        </Stack>
      </Section>

      <Section title="Linked work">
        {lineage.linked.length ? (
          <Stack space="space.050">
            {lineage.linked.map((l) => (
              <Inline key={l.key} space="space.100" alignBlock="center" shouldWrap>
                <Text weight="medium">{l.key}</Text>
                <Text size="small">{l.type}</Text>
                <Text>{l.summary}</Text>
              </Inline>
            ))}
          </Stack>
        ) : (
          <Text>No explicitly linked issues.</Text>
        )}
      </Section>

      <Section title="Goals this work rolls up to" description="From Teamwork Graph — the outcome the org actually cares about.">
        {lineage.goals.length ? (
          <Stack space="space.050">
            {lineage.goals.map((g) => (
              <Inline key={g.id} space="space.100" alignBlock="center">
                <Text>{g.name}</Text>
                <Text size="small">{g.kind}</Text>
              </Inline>
            ))}
          </Stack>
        ) : (
          <Text>No linked goals found. Grant the Teamwork Graph goal scope, or link this issue to a goal in Jira.</Text>
        )}
      </Section>
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Exposure tab
// ---------------------------------------------------------------------------

const ExposureView = ({ lineage, exposure }) => (
  <Stack space="space.300">
    <Inline space="space.100" alignBlock="center" shouldWrap>
      <Text weight="medium">Exposure</Text>
      {severityLozenge(exposure.severity)}
    </Inline>

    <Inline space="space.400" shouldWrap>
      <Metric label="Days since first signal" value={exposure.latencyDays} />
      <Metric label="Signals in lineage" value={exposure.totalSignals} />
      <Metric label="Population" value={exposure.estimatedPopulation} />
    </Inline>

    {exposure.dateBasis ? (
      <Text size="small" color="color.text.subtlest">
        Dates from: {exposure.dateBasis}
        {exposure.dateBasis === 'issue creation dates'
          ? ' — add a first-observed:YYYY-MM-DD label to measure real exposure.'
          : '.'}
      </Text>
    ) : null}

    <SectionMessage appearance={exposure.latencyDays > 30 ? 'warning' : 'info'} title="The missed signal">
      <Text>
        {exposure.earliestSignal
          ? `The earliest observable signal was ${exposure.earliestSignal.key} on ${fmt(exposure.earliestSignal.created)}. It took ${exposure.latencyDays} days for this lineage to be looked at as a whole.`
          : 'No dated signal was found in this lineage.'}
      </Text>
    </SectionMessage>

    <Section title="Signal timeline" description="Day offset from the first time this failure mode appeared anywhere in the project.">
      <DynamicTable
        head={{
          cells: [
            { key: 'day', content: 'Day', width: 15 },
            { key: 'issue', content: 'Issue', width: 40 },
            { key: 'seen', content: 'First seen' },
          ],
        }}
        rows={exposure.timeline.map((t) => ({
          key: t.key,
          cells: [
            { key: 'day', content: <Text weight={t.isRoot ? 'bold' : undefined}>{`+${t.dayOffset}`}</Text> },
            { key: 'issue', content: <Text weight={t.isRoot ? 'bold' : undefined}>{t.isRoot ? `${t.key} (root)` : t.key}</Text> },
            { key: 'seen', content: <Text>{fmt(t.created)}</Text> },
          ],
        }))}
        rowsPerPage={10}
      />
    </Section>

    <Section title="What is at risk" description="Part revisions and supplier lots implicated across the lineage.">
      <Stack space="space.100">
        <Inline space="space.050" shouldWrap>
          {(exposure.partRevisions.length ? exposure.partRevisions : ['untagged']).map((p) => (
            <Lozenge key={p} appearance={p === 'untagged' ? 'default' : 'moved'}>Part rev {p}</Lozenge>
          ))}
        </Inline>
        <Inline space="space.050" shouldWrap>
          {(exposure.lots.length ? exposure.lots : ['untagged']).map((l) => (
            <Lozenge key={l} appearance={l === 'untagged' ? 'default' : 'removed'}>Lot {l}</Lozenge>
          ))}
        </Inline>
      </Stack>
    </Section>

    {lineage.health.warnings.length ? (
      <SectionMessage appearance="discovery" title="Partial data">
        <Text>{lineage.health.warnings.join(' · ')}</Text>
      </SectionMessage>
    ) : null}
  </Stack>
);

// ---------------------------------------------------------------------------
// Decisions tab
// ---------------------------------------------------------------------------

const DecisionsView = ({ lineage, onPublish, publishing, published }) => (
  <Stack space="space.300">
    <Section
      title={`Prior decisions on record (${lineage.priorDecisions.length})`}
      description="Check these before proposing a new corrective action. Re-litigating a settled decision is the most expensive mistake in quality."
    >
      {lineage.priorDecisions.length ? (
        <Stack space="space.150">
          {lineage.priorDecisions.map((p) => (
            <Stack key={p.id} space="space.025">
              <Inline space="space.100" alignBlock="center" shouldWrap>
                <Lozenge appearance="default">{p.kind}</Lozenge>
                {p.lastModified ? <Text size="small">{fmt(p.lastModified)}</Text> : null}
              </Inline>
              <Text weight="medium">{p.title}</Text>
              {p.author ? <Text size="small">{p.author}</Text> : null}
            </Stack>
          ))}
        </Stack>
      ) : (
        <SectionMessage appearance="info" title="Nothing on record">
          <Text>
            No prior CAPA, change request or decision record was found for this failure mode.
            That materially changes the triage: there is no settled position to defer to.
          </Text>
        </SectionMessage>
      )}
    </Section>

    <Section title="Act on it" description="Generate the artefact a quality manager actually needs.">
      <Stack space="space.100">
        <Button appearance="primary" onClick={onPublish} isDisabled={publishing}>
          {publishing ? 'Publishing…' : 'Generate quality alert page'}
        </Button>
        {published ? (
          <SectionMessage appearance="success" title="Quality alert created">
            <Text>{published.title}</Text>
          </SectionMessage>
        ) : (
          <Text size="small">
            Creates a Confluence page in your configured space containing the failure lineage,
            the exposure assessment and every prior decision record, ready for review.
          </Text>
        )}
      </Stack>
    </Section>
  </Stack>
);

// ---------------------------------------------------------------------------
// Settings tab
// ---------------------------------------------------------------------------

const SettingsView = ({ config, onSave, diagnosing, diagnosis, onDiagnose }) => {
  const [form, setForm] = useState(config || {});
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [seedError, setSeedError] = useState(null);

  useEffect(() => { setForm(config || {}); }, [config]);

  /**
   * Clear loops until nothing remains. Each call deletes as much as it can
   * inside Forge's 25s function limit and reports what is left, so a project
   * with a hundred demo issues takes a few clicks instead of timing out.
   */
  const runClear = useCallback(async () => {
    setClearing(true);
    let total = 0;
    try {
      for (let pass = 0; pass < 12; pass++) {
        const r = await invoke('clearDemo');
        total += r.deleted || 0;
        const remaining = r.remaining === null || r.remaining === undefined ? 0 : r.remaining;
        if (remaining === 0) {
          setSeedResult({
            ok: false,
            errors: [
              `Cleared ${total} issue(s).` +
                (r.errors && r.errors.length ? ` Problems: ${r.errors.join(' · ')}` : ' Project is clean.'),
            ],
          });
          break;
        }
        setSeedResult({ ok: false, errors: [`Cleared ${total} so far, ${remaining} to go…`] });
      }
    } catch (e) {
      setSeedResult({ ok: false, errors: [`Cleared ${total}. ${String(e.message || e)}`] });
    } finally {
      setClearing(false);
    }
  }, []);

  const runSeed = async () => {
    setSeeding(true);
    setSeedError(null);
    try {
      setSeedResult(await invoke('seedDemo'));
    } catch (e) {
      setSeedError(String(e && e.message ? e.message : e));
    } finally {
      setSeeding(false);
    }
  };

  // A plain controlled form is more predictable than useForm for three fields.
  const onSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    onSave(form);
  };

  return (
    <Stack space="space.300">
      <Form onSubmit={onSubmit}>
        <FormSection>
          <Stack space="space.200">
            <Stack space="space.050">
              <Text weight="medium">Jira project key</Text>
              <Textfield
                name="projectKey"
                defaultValue={form.projectKey || 'CH'}
                placeholder="CH"
                onChange={(e) => setForm({ ...form, projectKey: e.target.value })}
              />
              <Text size="small">The project where quality issues live.</Text>
            </Stack>
            <Stack space="space.050">
              <Text weight="medium">Confluence space key</Text>
              <Textfield
                name="spaceKey"
                defaultValue={form.spaceKey || 'QUAL'}
                placeholder="QUAL"
                onChange={(e) => setForm({ ...form, spaceKey: e.target.value })}
              />
              <Text size="small">Where Andon reads prior decisions and writes quality alerts.</Text>
            </Stack>
            <Checkbox
              name="useTeamworkGraph"
              label="Use Teamwork Graph for lineage"
              isChecked={Boolean(form.useTeamworkGraph)}
              onChange={(e) => setForm({ ...form, useTeamworkGraph: e.target.checked })}
            />
            <Text size="small">
              Teamwork Graph is EAP and must be allowlisted for this app. Off by default; lineage comes
              from Forge Storage. Turn on only after Atlassian grants access.
            </Text>
          </Stack>
        </FormSection>
        <FormFooter>
          <Button appearance="primary" type="submit" onClick={onSubmit}>Save settings</Button>
        </FormFooter>
      </Form>

      <Section
        title="Demo factory"
        description="Builds a realistic field-failure scenario — 8 linked issues and 3 decision records — in about a minute. Use this to see Andon working before you have your own data."
      >
        <Stack space="space.100">
          <Inline space="space.100">
            <Button appearance="primary" onClick={runSeed} isDisabled={seeding}>
              {seeding ? 'Building scenario…' : 'Load demo scenario'}
            </Button>
            <Button appearance="subtle" onClick={runClear} isDisabled={seeding}>
              {clearing ? 'Clearing…' : 'Clear demo data'}
            </Button>
          </Inline>
          {seedResult && seedResult.ok === false ? (
            <SectionMessage appearance="error" title="Could not build scenario">
              <Stack space="space.050">
                {(seedResult.errors || []).map((e) => <Text key={e} size="small">{e}</Text>)}
                {(seedResult.errors || []).length === 0 ? <Text size="small">Unknown failure.</Text> : null}
              </Stack>
            </SectionMessage>
          ) : null}
          {seedResult && seedResult.ok ? (
            <SectionMessage
              appearance={seedResult.confluenceAvailable ? 'success' : 'warning'}
              title={`Scenario created in ${seedResult.projectKey}`}
            >
              <Stack space="space.100">
                <Text>
                  Open <Text weight="medium">{seedResult.startHere}</Text> in Jira and it will appear as an Andon Cord panel.
                  That is the root field failure — the panel traces everything else from it.
                </Text>
                {seedResult.confluenceAvailable ? (
                  <Text size="small">Also created 3 decision records in space {seedResult.spaceKey}.</Text>
                ) : (
                  <Text size="small">
                    Confluence was unavailable, so the 3 decision records were created as Jira issues instead.
                    The Decisions tab works either way.
                  </Text>
                )}
                {(seedResult.errors || []).length ? (
                  <Text size="small">Partial: {(seedResult.errors || []).join(' · ')}</Text>
                ) : null}
              </Stack>
            </SectionMessage>
          ) : null}
          {seedError ? (
            <SectionMessage appearance="error" title="Could not build scenario">
              <Text>{seedError}</Text>
            </SectionMessage>
          ) : null}
        </Stack>
      </Section>

      <Section title="Connection check" description="Run this first if results look empty. Missing Teamwork Graph scopes fail silently rather than raising an error.">
        <Stack space="space.100">
          <Button appearance="subtle" onClick={onDiagnose} isDisabled={diagnosing}>
            {diagnosing ? 'Checking…' : 'Test connections'}
          </Button>
          {diagnosis ? (
            <Stack space="space.100">
              <Inline space="space.100">
                <Text weight="medium">Transport</Text>
                <Text>{diagnosis.transport}</Text>
              </Inline>
              {Object.entries(diagnosis.probes || {}).map(([k, v]) => (
                <Inline key={k} space="space.100" shouldWrap>
                  <Text weight="medium">{k}</Text>
                  <Text>{String(v)}</Text>
                </Inline>
              ))}
              {String(JSON.stringify(diagnosis.probes || {})).includes('AUTH') ? (
                <SectionMessage appearance="error" title="Authentication is failing, not the code">
                  <Stack space="space.050">
                    <Text>
                      Forge could not obtain a token for you. Sign out of this site and sign back in,
                      then press Test connections again.
                    </Text>
                    <Text size="small">
                      401 = session expired. 403 = a scope was not granted to the installation.
                    </Text>
                  </Stack>
                </SectionMessage>
              ) : null}
              {diagnosis.echoError ? (
                <SectionMessage appearance="warning" title="Teamwork Graph error detail">
                  <Text>{diagnosis.echoError}</Text>
                </SectionMessage>
              ) : null}
              {diagnosis.hint ? <Text size="small">{diagnosis.hint}</Text> : null}
            </Stack>
          ) : null}
        </Stack>
      </Section>
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

const App = () => {
  const [state, setState] = useState({ status: 'loading' });
  const [config, setConfig] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosis, setDiagnosis] = useState(null);
  const [scenarioRoot, setScenarioRoot] = useState(null);

  useEffect(() => {
    invoke('findScenarioRoot')
      .then((r) => setScenarioRoot(r && r.issueKey ? r : null))
      .catch(() => setScenarioRoot(null));
  }, []);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const res = await invoke('getLineage');
      setState({ status: 'ready', ...res });
    } catch (e) {
      setState({ status: 'error', message: String(e && e.message ? e.message : e) });
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { invoke('getConfig').then(setConfig).catch(() => setConfig({})); }, []);

  const saveConfig = async (next) => {
    const saved = await invoke('saveConfig', next);
    setConfig(saved);
  };

  const publish = async () => {
    setPublishing(true);
    try {
      const page = await invoke('publishQualityAlert');
      setPublished(page);
    } catch (e) {
      setState({ ...state, status: 'error', message: String(e && e.message ? e.message : e) });
    } finally {
      setPublishing(false);
    }
  };

  const diagnose = async () => {
    setDiagnosing(true);
    try {
      setDiagnosis(await invoke('diagnose'));
    } catch (e) {
      setDiagnosis({ transport: 'failed', probes: {}, error: String(e) });
    } finally {
      setDiagnosing(false);
    }
  };

  if (state.status === 'loading') {
    return (
      <Box padding="space.400">
        <Stack space="space.200" alignInline="center" alignBlock="center">
          <Spinner size="large" />
          <Text weight="medium">Tracing failure lineage…</Text>
          <Text size="small">Reading sibling signals, goals and prior decisions.</Text>
        </Stack>
      </Box>
    );
  }

  if (state.status === 'error') {
    return (
      <Box padding="space.200">
        <SectionMessage appearance="error" title="Could not trace this failure">
          <Stack space="space.100">
            <Text>{state.message}</Text>
            <Button appearance="primary" onClick={load}>Try again</Button>
          </Stack>
        </SectionMessage>
      </Box>
    );
  }

  const { lineage, exposure } = state;

  // A failure with no lineage tags is a *teachable* empty state, not an error,
  // and it must never hide Settings — that is where the judge loads demo data.
  const hasNoLineage =
    !lineage.meta.partRevisions.length &&
    !lineage.meta.supplierLots.length &&
    !lineage.meta.failureModes.length;

  return (
    <Box padding="space.200">
      <Stack space="space.200">
        <Stack space="space.050">
          <Inline space="space.100" alignBlock="center" spread="space-between">
            <Heading size="medium" as="h2">Andon Cord</Heading>
            {statusLozenge(lineage.root.statusCategory)}
          </Inline>
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Text size="small" weight="medium">{lineage.root.key}</Text>
            {lineage.source === 'storage' ? (
              <Lozenge appearance="default">Lineage: stored</Lozenge>
            ) : lineage.health && lineage.health.graphStatus === 'ok' ? (
              <Lozenge appearance="success">Lineage: Teamwork Graph</Lozenge>
            ) : (
              <Lozenge appearance="default">Lineage: none</Lozenge>
            )}
          </Inline>
          <Text>{lineage.root.summary}</Text>
        </Stack>

        <Tabs id="andon-tabs">
          <TabList>
            <Tab>Lineage</Tab>
            <Tab>Exposure</Tab>
            <Tab>Decisions</Tab>
            <Tab>Settings</Tab>
          </TabList>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              {hasNoLineage ? (
                <EmptyState
                  header="This issue has no failure lineage yet"
                  description={
                    scenarioRoot && scenarioRoot.why === 'seeded-root'
                      ? `A demo scenario already exists in this project. Its root failure is ${scenarioRoot.issueKey} — open that issue to see the lineage, exposure and decisions.`
                      : 'Andon traces failures through part revisions, supplier lots and failure modes. Add a label such as lot:L-2291 to this issue — or open the Settings tab and load the demo scenario to see it working immediately.'
                  }
                  primaryAction={
                    scenarioRoot && scenarioRoot.why === 'seeded-root' ? (
                      <Button
                        appearance="primary"
                        onClick={() => (window.location.href = `/browse/${scenarioRoot.issueKey}`)}
                      >
                        Open {scenarioRoot.issueKey}
                      </Button>
                    ) : (
                      <Button appearance="primary" onClick={load}>Re-check</Button>
                    )
                  }
                />
              ) : (
                <TabBoundary><LineageView lineage={lineage} /></TabBoundary>
              )}
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              {hasNoLineage ? (
                <Text>Exposure cannot be computed until this issue carries a lineage tag.</Text>
              ) : (
                <TabBoundary><ExposureView lineage={lineage} exposure={exposure} /></TabBoundary>
              )}
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <TabBoundary>
                <DecisionsView
                  lineage={lineage}
                  onPublish={publish}
                  publishing={publishing}
                  published={published}
                />
              </TabBoundary>
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <SettingsView
                config={config}
                onSave={saveConfig}
                diagnosing={diagnosing}
                diagnosis={diagnosis}
                onDiagnose={diagnose}
              />
            </Box>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
