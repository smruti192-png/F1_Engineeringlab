import React, { createContext, useContext, useState } from 'react';

const SelectionContext = createContext(null);

// Holds the cross-tab selection: season → session → driver A + lap A, and the
// comparison driver B + lap B. The selection header drives A; the comparison
// tab drives B.
export function SelectionProvider({ children }) {
  const [year, setYear] = useState(2024);
  const [meetingKey, setMeetingKey] = useState(null);
  const [sessionKey, setSessionKey] = useState(null);
  const [driverNumber, setDriverNumber] = useState(null);
  const [lapNumber, setLapNumber] = useState(null);
  const [driverNumberB, setDriverNumberB] = useState(null);
  const [lapNumberB, setLapNumberB] = useState(null);
  // 'race' = Full Race summary (lightweight lap/session data, no car telemetry);
  // 'lap'  = Individual Lap (detailed telemetry fetched on demand for the chosen lap).
  const [mode, setMode] = useState('race');

  const resetComparison = () => {
    setDriverNumberB(null);
    setLapNumberB(null);
  };

  return (
    <SelectionContext.Provider
      value={{
        year, setYear,
        meetingKey, setMeetingKey,
        sessionKey, setSessionKey,
        driverNumber, setDriverNumber,
        lapNumber, setLapNumber,
        driverNumberB, setDriverNumberB,
        lapNumberB, setLapNumberB,
        resetComparison,
        mode, setMode,
      }}
    >
      {children}
    </SelectionContext.Provider>
  );
}

export const useSelection = () => useContext(SelectionContext);
