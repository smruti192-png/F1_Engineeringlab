import React, { useState, useEffect } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { SelectionProvider, useSelection } from '@/context/SelectionContext';
import SelectionHeader from '@/components/SelectionHeader';
import OverviewTab from '@/components/tabs/OverviewTab';
import TelemetryTab from '@/components/tabs/TelemetryTab';
import ComparisonTab from '@/components/tabs/ComparisonTab';

function DashboardInner() {
  const { mode } = useSelection();
  const [tab, setTab] = useState('overview');
  // Reset to the overview/race tab whenever the mode changes.
  useEffect(() => { setTab('overview'); }, [mode]);
  const raceMode = mode === 'race';
  return (
    <div className="max-w-[1400px] mx-auto px-4 py-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="overview">{raceMode ? 'Race Overview' : 'Overview'}</TabsTrigger>
          {!raceMode && <TabsTrigger value="telemetry">Telemetry</TabsTrigger>}
          {!raceMode && <TabsTrigger value="comparison">Comparison</TabsTrigger>}
        </TabsList>
        <TabsContent value="overview"><OverviewTab /></TabsContent>
        {!raceMode && <TabsContent value="telemetry"><TelemetryTab /></TabsContent>}
        {!raceMode && <TabsContent value="comparison"><ComparisonTab /></TabsContent>}
      </Tabs>
    </div>
  );
}

export default function Dashboard() {
  return (
    <SelectionProvider>
      <SelectionHeader />
      <DashboardInner />
    </SelectionProvider>
  );
}