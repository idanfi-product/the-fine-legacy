// The Fine Legacy: the interface around the picture. Menu, saving, hints, first
// tips, speech text, "look around" and map names. index.html calls it once with
// the game's own functions and then through the hooks returned at the bottom.
(function () {
    'use strict';

    const params = new URLSearchParams(location.search);
    const DEV = params.has('dev');
    document.documentElement.classList.toggle('dev', DEV);

    // Test addresses start clean and leave the player's saved game alone.
    const SAVES = !(DEV || params.has('skip')) || params.has('continue');
    const SAVE_KEY = 'fineLegacy.save';
    const SLOTS_KEY = 'fineLegacy.slots';
    const LOAD_KEY = 'fineLegacy.loading'; // in sessionStorage: the page is reloading into a chosen save
    const SLOTS = 8;

    const store = {
        get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch (e) {} },
        remove(key) { try { localStorage.removeItem(key); } catch (e) {} }
    };

    // =====================================================================
    // HINTS. The first step that isn't done yet is the one the player gets
    // help with: done(flags, bag). Each has a nudge, a clearer hint, and the answer.
    // =====================================================================
    const HINTS = [
        // Act I: several threads at once. `needs` says when a step can be done, `near` what belongs to it,
        // so the player gets help with whatever they had their hands on last.
        { done: f => f.keyTaken, near: ['giantMask', 'birthdayCard'], room: 'studio', say: ['The birthday card quotes something Saba told you and Idan.', 'Everyone wears a mask, he said, so look them in the eye. There is a very big mask in the studio.', 'In the studio, pick up the Giant Stone Mask. You get an iron key.'] },
        { done: f => f.hoistUnlocked, needs: f => f.keyTaken, near: ['gantryCrane', 'hoistKey', 'heavySlab', 'crate1948Spot'], room: 'yard', say: ['An iron key has to open something made of iron.', 'Out in the courtyard, the crane has a control box with a small keyhole.', 'In the courtyard, use the Iron Key on the Gantry Crane Hoist.'] },
        { done: f => f.slabLifted, needs: f => f.hoistUnlocked, near: ['gantryCrane', 'heavySlab', 'crate1948Spot'], room: 'yard', say: ['The crate in the courtyard has something heavy on top.', 'The crane is humming now, but nobody has told it what to lift.', 'Choose Use, then the Gantry Crane Hoist, then the Heavy Slab on the crate.'] },
        { done: f => f.barTaken || f.crateOpened, needs: f => f.slabLifted, near: ['crate1948Spot', 'wBar', 'wBoard', 'floorTools', 'heavySlab'], room: 'toolwall', say: ['The lid of the 1948 crate is nailed down. Hands will not do it.', 'His workshop is round the corner from the studio. Not everything in the pipe there is for walking.', 'In the workshop, pick up the Flat Iron Bar from among the walking sticks.'] },
        { done: f => f.crateOpened, needs: f => f.slabLifted && f.barTaken, near: ['crate1948Spot', 'ironBar', 'heavySlab'], room: 'yard', say: ['You are carrying something flat, and split like a hoof.', 'It would fit under a lid, between the nails.', 'In the courtyard, use the Flat Iron Bar on the 1948 Shipping Crate.'] },
        { done: f => f.ironstonePlaced, needs: f => f.crateOpened, near: ['basaltFigure', 'ironstone', 'crate1948Spot', 'kDoor'], room: 'studio', say: ['The note on the ironstone says it has been put down long enough.', 'One of the figures in the studio is holding up nothing at all.', 'In the studio, use the Rough Ironstone on the Carved Basalt Figure. You get a key.'] },
        { done: (f, bag) => f.sackSearched || f.journalRead || bag.includes('journal'), needs: f => f.crateOpened, near: ['crate1948Spot', 'ironstone'], room: 'yard', say: ['He would not send a crate across the world for one stone.', 'There is a lot of straw in that crate.', 'In the courtyard, open the 1948 Shipping Crate again. You get a journal and an old map.'] },
        { done: f => f.journalRead, needs: (f, bag) => bag.includes('journal'), near: ['journal', 'oldMap', 'crate1948Spot'], room: 'yard', say: ['You are carrying a book you have not read.', 'The family journal says where Saba left his things.', 'Open the Family Journal in your bag.'] },
        { done: f => f.kilkennystreetVisited || f.kilkennyVisited, needs: f => f.journalRead, near: ['journal', 'oldMap'], room: 'studio', say: ['The journal names a place far to the south.', 'There is an old map in your bag, and it has a mark on it.', 'Open the Old Map and choose Johannesburg.'] },
        { done: f => f.kilkennyVisited, needs: f => f.journalRead && f.ironstonePlaced, near: ['kDoor', 'flatKey', 'basaltFigure'], room: 'kilkennystreet', say: ['You have a door key now. Which door was locked?', "The journal calls it his mother's key, and she lived at Kilkenny Court.", 'In Johannesburg, use the Flat Key on the Entrance.'] },
        { done: f => f.hazelNoteFound || f.planFound, needs: f => f.kilkennyVisited, near: ['familyPhoto'], room: 'kilkenny', say: ['Something in the flat does not hang quite right.', 'Pictures on a wall can have things behind them.', 'In the flat in Johannesburg, pull the Photograph.'] },
        { done: f => f.blankPageFound, needs: f => f.kilkennyVisited, near: ['deskJhb', 'hazelNote'], room: 'kilkenny', say: ['Where would you keep a letter?', 'The drawer of the writing desk is open a crack.', 'In the flat in Johannesburg, open the Writing Desk.'] },
        { done: f => f.liliesleafOpen, needs: f => f.blankPageFound, near: ['blankPage', 'deskJhb', 'deskLampJhb', 'jhbBooks', 'hazelNote', 'lemon'], room: 'kilkenny', say: ["A blank page isn't always blank. Look at what Arthur liked to read.", 'Some inks only show when they get hot. Hazel nearly lost the curtains that way.', 'Use the Desk Lamp to switch it on. Then use the Blank Page on the Desk Lamp.'] },
        { done: f => f.liliesleafVisited, needs: f => f.liliesleafOpen, near: ['arthurLetter', 'taxi', 'cabDriver', 'oldMap'], room: 'kilkennystreet', say: ["Arthur's letter tells you where to go next.", 'It is not on the map, and it is too far to walk. Somebody down in the street knows the roads.', "Read Arthur's Letter. Then open the Taxi outside Kilkenny Court and say: Liliesleaf."] },
        { done: f => f.shedOpened, needs: f => f.liliesleafVisited, near: ['shedDoor', 'arthurLetter'], room: 'liliesleaf', say: ["The shed wants four numbers. Arthur's letter is about a year.", 'Which year did David and Arthur sail? It is painted on the crate at home.', 'Open the Shed Door. Turn the wheels to 1, 9, 4, 8, then choose Pull.'] },
        { done: f => f.planFound, needs: f => f.shedOpened, near: ['verandaSteps', 'trowel', 'hazelNote'], room: 'liliesleaf', say: ['Hazel wrote about looking for her earrings, and where she was standing.', 'Somebody has mended the middle front step, and you have a trowel.', 'Use the Trowel on the Veranda Steps.'] },
        { done: f => f.act1Complete, needs: f => f.planFound, near: ['escapePlan'], room: 'liliesleaf', say: ['You found a plan. Have you read it?', 'It is in your bag.', 'Open the Escape Plan, then continue to London.'] },
        // Act II
        { act: 2, done: f => f.undergroundVisited, needs: f => f.act1Complete, near: ['escapePlan', 'oldMap'], room: 'liliesleaf', say: ['The plan leads to London.', 'London is on your map.', 'Open the Old Map and choose London.'] },
        { act: 2, done: f => f.homeVisited || f.passageComplete, needs: f => f.undergroundVisited, near: ['wayOut', 'stationSign'], room: 'underground', say: ["Saba's plan said: the family's house first.", 'The house is just up the stairs from the station.', 'Open the Way Out.'] },
        { act: 2, done: f => f.notesTaken || f.museumOpen, needs: f => f.homeVisited, near: ['mantelEnvelope', 'homeFire', 'lineMap'], room: 'home', say: ['Somebody left a message where every visitor would see it.', 'Look at the mantelpiece, above the fire.', 'In the family home, pick up the Envelope.'] },
        { act: 2, done: f => f.notesRead || f.museumOpen, needs: f => f.notesTaken, near: ['transitNotes', 'homeMirror', 'lineMap'], room: 'home', say: ["Saba's notes are written strangely. Try looking at them another way round.", 'What turns writing back to front?', 'In the family home, use the Transit Notes on the Mirror.'] },
        { act: 2, done: f => f.sixpenceTaken || f.museumOpen, needs: f => f.homeVisited, near: ['overcoat', 'coatLeft', 'coatRight', 'coatInside', 'bowlerHat', 'ticketMachine', 'lineMap'], room: 'home', say: ["The trains need a ticket, and the machine has prices in shillings.", "Who in this family would still have old money? His coat is hanging in the family home.", "In the family home, open the Inside Pocket of the Old Overcoat."] },
        { act: 2, done: f => f.ticketBought || f.museumOpen, needs: f => f.sixpenceTaken, near: ['sixpence', 'ticketMachine'], room: 'underground', say: ['You have an old coin. Who still takes old coins?', 'The red ticket machine in the station does.', 'In the Underground, use the Old Sixpence on the Ticket Machine.'] },
        { act: 2, done: f => f.trainPhase || f.museumOpen, needs: f => f.ticketBought, near: ['ticket', 'lineMap', 'transitNotes'], room: 'underground', say: ['You have a ticket. Now you need the way.', 'The transit notes give the line, the direction and the number of stops.', 'Use the Line Map. Choose the red line, east, then Tottenham Court Road.'] },
        { act: 2, done: f => f.trainPhase === 'here' || f.museumOpen, needs: f => f.trainPhase, near: ['train', 'platformEdge', 'arrivals', 'lineMap'], room: 'underground', say: ['You know the way now. All you need is a train.', 'It stops right at this platform. The board over the map says when.', 'Wait in the Underground. The train comes in a few seconds.'] },
        { act: 2, done: f => f.museumOpen, needs: f => f.trainPhase === 'here', near: ['train', 'platformEdge', 'arrivals', 'lineMap'], room: 'underground', say: ['There is a train at the platform.', 'Its doors are open. If you miss it, another one comes.', 'In the Underground, click the Train.'] },
        { act: 2, done: f => f.glassesTaken || f.cardRead || f.shelfRead || f.passageComplete, needs: f => f.museumOpen, near: ['caseCard', 'clayFigure', 'hallBowl', 'intercom', 'staffDoor'], room: 'museum', say: ['There is something in the Museum that is too small to read.', 'Saba left his reading glasses at the family home, in the hall.', 'In the family home, pick up what is in the Brass Bowl.'] },
        { act: 2, done: f => f.cardRead || f.shelfRead || f.passageComplete, needs: f => f.museumOpen && f.glassesTaken, near: ['caseCard', 'clayFigure', 'glasses', 'intercom', 'staffDoor', 'egyptWay'], room: 'museum', say: ["One of the figures in the Museum looks a lot like Saba's.", 'It is in the Egyptian Gallery, and the card beside it is tiny. You have his glasses.', "In the Egyptian Gallery, use Saba's Glasses on the Small Card."] },
        { act: 2, done: f => f.shelfRead || f.passageComplete, needs: f => f.cardRead, near: ['rrCatalogue', 'rrLibrarian', 'readingDoor', 'intercom', 'staffDoor'], room: 'readingroom', say: ["The figure's card sends you to a catalogue. Where would a museum keep one?", 'In the Reading Room, things are filed under what they are, not who made them. What is the figure holding?', 'In the Reading Room, open the Card Catalogue and choose S to Z.'] },
        { act: 2, done: f => f.vaultOpen || f.passageComplete, needs: f => f.shelfRead, near: ['intercom', 'staffDoor', 'caseCard', 'clayFigure'], room: 'museum', say: ["The staff door is locked, but somebody is behind it.", "Ring the intercom. It wants a name and a shelf, and the catalogue card had both.", "Use the Intercom. Say Fine, then Shelf 40."] },
        { act: 2, done: f => f.caseOpened || f.familyProven || f.passageComplete, needs: f => f.homeVisited && (f.vaultOpen || f.shelfRead), near: ['suitcase', 'vPemberton', 'vLedger', 'vShelf40', 'vShelves'], room: 'vault', say: ['Mr. Pemberton wants to see what Arthur was disguised as.', 'His red ledger says where a certain travelling case went.', 'In the family home, open the Travel Case.'] },
        { act: 2, done: f => f.familyProven || f.passageComplete, needs: f => f.caseOpened && f.vaultOpen, near: ['collar', 'vPemberton', 'vLedger', 'vShelf40', 'vShelves'], room: 'vault', say: ['Mr. Pemberton asked to be shown something.', 'What you found in the travel case was a disguise.', "In the Archives, give the Priest's Collar to Mr. Pemberton."] },
        { act: 2, done: f => f.envelopeTaken || f.passageComplete, needs: f => f.familyProven, near: ['vShelf40', 'vShelves', 'vPemberton'], room: 'vault', say: ['Mr. Pemberton trusts you now. You came for something on a shelf.', 'The catalogue in the Reading Room gave the number.', 'In the Archives, pick up what is on Shelf 40.'] },
        { act: 2, done: f => f.stampSteamed || f.passageComplete, needs: f => f.envelopeTaken, near: ['stampedEnvelope', 'vKettle', 'vPemberton', 'buriedBox', 'sandGlobe'], room: 'vault', say: ["That's a lot of glue for one stamp.", "Steam loosens glue, and Mr. Pemberton's kettle never stops.", 'In the Archives, use the Stamped Envelope on the Copper Kettle.'] },
        { act: 2, done: f => f.passageComplete, needs: f => f.stampSteamed, near: ['lastLetter'], room: 'vault', say: ['There was a letter in that envelope.', 'It is in your bag now.', "Open Saba's Letter."] },
        // Act III: getting into the old room and getting to school are two separate threads
        { act: 3, done: f => f.streetVisited || f.doorNoteRead, needs: f => f.passageComplete, near: ['lastLetter', 'oldMap'], room: 'vault', say: ['The second stamp was Dutch.', 'Amsterdam is on your map.', 'Open the Old Map and choose Amsterdam.'] },
        { act: 3, done: f => f.doorNoteRead || f.keyFound, needs: f => f.streetVisited, near: ['sDoor', 'sNote', 'sUpDoor', 'sWindows'], room: 'street', say: ['The left-hand blue door is locked, but somebody left a message on it.', 'Read the note. It is a small riddle about who has the key.', 'In Van Bree Straat, look at the Note on the Door.'] },
        { act: 3, done: f => f.canalVisited || f.keyFound, needs: f => f.doorNoteRead, near: ['sDoor', 'sNote', 'sCanalWay'], room: 'street', say: ['Who always knows what time it is?', 'Somebody with a shop full of clocks. It is just round the corner.', 'In Van Bree Straat, use the Way to the Canal.'] },
        { act: 3, done: f => f.saddleTaken, needs: f => f.canalVisited, near: ['cCat', 'cKey', 'cBrouwer', 'sBikes', 'sBlackBike'], room: 'canal', say: ['The key is under a cat who has no reason to move. What would he like better than paper?', "Every winter he takes one of Mevrouw Brouwer's cardigans. One of the bicycles in the street is dressed for winter too.", 'In Van Bree Straat, pick up the Bicycle Saddle.'] },
        { act: 3, done: f => f.catMoved, needs: f => f.saddleTaken, near: ['sheepskin', 'cCat', 'cKey', 'cBrouwer'], room: 'canal', say: ['You have something soft and warm. Who would like that?', 'Spinoza is asleep in the clock shop, by the canal.', 'In the clock shop, use the Sheepskin on Spinoza the Cat.'] },
        { act: 3, done: f => f.keyFound, needs: f => f.catMoved, near: ['cCat', 'cKey'], room: 'canal', say: ['Spinoza has moved. What was he lying on?', 'There is a key where the cat was.', 'In the clock shop, pick up Something Shiny.'] },
        { act: 3, done: f => f.doorOpened, needs: f => f.keyFound, near: ['souterrainKey', 'sDoor'], room: 'street', say: ['You have the key to your old front door.', 'Back in the street, the left-hand blue door is waiting.', 'In Van Bree Straat, use the Old Key on the Souterrain Door.'] },
        { act: 3, done: f => f.scriptTaken, needs: f => f.doorOpened, near: ['dLectern', 'dLights', 'dCurtain', 'nScript'], room: 'noamroom', say: ['There is something here that you never handed in at school.', 'It is on the desk in the old room.', 'In the old room, pick up the Crucible Script.'] },
        { act: 3, done: f => f.diaryRead || f.schoolOpen, needs: f => f.streetVisited, near: ['nComputer', 'nRisk', 'sStop', 'timetable'], room: 'noamroom', say: ['How did you use to get to school? You used to write everything down.', 'The old computer in your old room wants a password. Somebody has left a game on the floor, and your armies are still standing on it.', 'In the old room, use the Old Computer and choose AUSTRALIA.'] },
        { act: 3, done: f => f.schoolOpen, needs: f => f.diaryRead, near: ['sStop', 'timetable'], room: 'street', say: ['The iron post in the street is where the school shuttle stops.', 'Your diary says which shuttle was yours, and where you sat.', 'In Van Bree Straat, use the Shuttle Stop. Choose the third one, the 8:20, and sit on the left.'] },
        { act: 3, done: f => f.scriptOrdered, needs: f => f.scriptTaken && f.schoolOpen, near: ['script', 'dLectern', 'dCurtain'], room: 'school', say: ['The play runs from spring to autumn, but the acts are out of order.', 'The notes in the script say when each act happens: spring, eight days later, and autumn at the end.', 'In the theatre, use the Crucible Script on the Wooden Stand. If it opens to be read, use it once more. Choose the bedroom, the farmhouse, the court, then the prison cell.'] },
        { act: 3, done: f => f.stageLight >= 3 || f.curtainOpen, needs: f => f.scriptTaken && f.schoolOpen, near: ['dLights', 'dFootlights', 'dSpots'], room: 'school', say: ['Every act has its own light.', 'The notes in the script say what each light is like: a flamingo, hot coals, a yellow bird, the deep end of a pool.', 'Use the Lighting Desk. Choose pink, red, yellow, then blue.'] },
        { act: 3, done: f => f.daniLetterTaken, needs: f => f.curtainOpen, near: ['dCurtain', 'dEnvelope'], room: 'school', say: ['The curtain is open. Look at the stage.', 'Somebody left an envelope there.', 'In the theatre, pick up the Envelope.'] },
        { act: 3, done: f => f.act3Complete, needs: f => f.daniLetterTaken, near: ['daniLetter'], room: 'school', say: ['You have a letter from Dani.', 'It is in your bag.', "Open Dani's Letter."] },
        // Act IV
        { act: 4, done: f => f.daniVisited, needs: f => f.act3Complete, near: ['daniLetter', 'oldMap'], room: 'school', say: ["Dani's letter came from across the ocean.", 'New York is on your map.', 'Open the Old Map and choose New York.'] },
        { act: 4, done: f => f.fridgeRead || f.passFound, needs: f => f.daniVisited, near: ['aDani', 'aFridge', 'aRecords', 'aTurntable', 'fDoorkeeper'], room: 'dani', say: ['Dani has a festival pass for you, and he has lost it.', 'He used it as a bookmark while he was writing his speech. He leaves notes for himself on his studio door.', "In Dani's apartment, look at the Studio Door until you find his note about the speech."] },
        { act: 4, done: f => f.passFound, needs: f => f.fridgeRead, near: ['aDani', 'aFridge', 'aRecords', 'aTurntable', 'fDoorkeeper'], room: 'dani', say: ["The pass is in the book Dani was reading for his speech.", 'Somebody said that the figure is already inside the stone. He was a sculptor, in Italy, five hundred years ago.', "In Dani's apartment, use the Bookshelf and choose 'Michelangelo'."] },
        { act: 4, done: f => f.festivalVisited, needs: f => f.passFound, near: ['guestPass', 'aDoor'], room: 'dani', say: ['You have a pass. Where does it let you in?', "The film festival is a subway ride from Dani's front door.", "Open Dani's Front Door and choose the film festival."] },
        { act: 4, done: f => f.passShown, needs: f => f.passFound && f.festivalVisited, near: ['guestPass', 'fDoorkeeper', 'fRope', 'fCurtain'], room: 'festival', say: ['Somebody at the festival decides who gets past the rope.', 'The doorkeeper asked to see a pass, and you have one.', 'At the festival, give the Festival Pass to the Doorkeeper.'] },
        { act: 4, done: f => f.reelTaken, needs: f => f.passShown, near: ['fPopcorn', 'fReel', 'fDoorkeeper', 'fSnacks'], room: 'festival', say: ['The film came in a round tin, and somebody at the festival tidied it away.', 'The popcorn stand wobbles. What is it standing on?', 'At the festival, pick up the Popcorn Machine Leg.'] },
        { act: 4, done: f => f.cassetteTaken, needs: f => f.passFound, near: ['fBooth', 'cassette', 'filmReel', 'aDani', 'nComputer'], room: 'noamroom', say: ['The film needs its words, and you are the one who wrote them.', 'You wrote the story down long ago. It is still on your old computer in Amsterdam.', "Open the Old Map and go to Amsterdam. In the old room, use the Old Computer and choose 'Through the Lion's Eyes'."] },
        { act: 4, done: (f, bag) => f.reelIn || f.reelGiven || bag.includes('soundReel'), needs: f => f.reelTaken, near: ['filmReel', 'fBooth'], room: 'festival', say: ['You have the picture and the words, but not together.', 'The booth at the festival has a machine that joins them.', 'At the festival, use the Film Reel on the Projection Booth.'] },
        { act: 4, done: (f, bag) => f.tapeIn || f.reelGiven || bag.includes('soundReel'), needs: f => f.cassetteTaken && f.passShown, near: ['cassette', 'fBooth'], room: 'festival', say: ['The picture is in the machine, and the lion has nothing to think.', 'The machine has a second side, for the words.', "At the festival, use the Lion's Eyes Disk on the Projection Booth."] },
        { act: 4, done: f => f.reelGiven, needs: (f, bag) => bag.includes('soundReel'), near: ['soundReel', 'fDoorkeeper', 'fBooth'], room: 'festival', say: ['The film is finished. Somebody is waiting for it.', 'The doorkeeper has a full cinema and nothing to show it.', 'At the festival, give the Finished Film to the Doorkeeper.'] },
        { act: 4, done: f => f.scarsdaleVisited, needs: f => f.reelGiven, near: ['contacts', 'yearbook'], room: 'festival', say: ['The doorkeeper gave you a key.', "It is for the study in Scarsdale, where your old school things are. Poppy needs a page of them for her chart.", 'At the festival, open the Exit Doors and choose Scarsdale.'] },
        { act: 4, done: f => f.mailRead || f.schoolBoxFound, needs: f => f.reelGiven && f.scarsdaleVisited, near: ['yMailbox', 'tCarton', 'contacts', 'lHall'], room: 'scarsdale', say: ['The school things are in the study, but in which box?', 'Somebody sent a card about it.', 'In Scarsdale, open the Mailbox.'] },
        { act: 4, done: f => f.schoolBoxFound, needs: f => f.reelGiven && f.mailRead, near: ['yMailbox', 'tCarton', 'contacts', 'lHall', 'yStop'], room: 'study', say: ['The card says: the box with the picture of what stopped here every morning.', 'Four boxes, four little drawings. Only one of them could stop at a house.', 'In the study in Scarsdale, open the Big Carton and choose the bus. In the living room, its door is on the left.'] },
        { act: 4, done: f => f.porchVisited || f.poppyVisited, needs: f => f.act3Complete, near: ['yearbook', 'oldMap'], room: 'study', say: ["Somebody is drawing a chart of your whole journey, to see where it goes next. Dani's letter says who.", 'Poppy lives in Boston. She needs a page from every city.', 'Open the Old Map and choose Boston.'] },
        { act: 4, done: f => f.poppyVisited, needs: f => f.porchVisited, near: ['bDoor'], room: 'porch', say: ["You are on Poppy's porch, and it is warmer inside.", 'The door is at the top of the steps.', "On Poppy's porch, open the Front Door."] },
        { act: 4, done: f => f.laidPlan, needs: f => f.poppyVisited, near: ['escapePlan', 'pTable', 'pPoppy'], room: 'poppy', say: ['Poppy needs four pages with handwriting on them, one from each city on her chart.', 'The first is from Johannesburg. You found more than one there.', "In Poppy's house, use the Escape Plan on the Chart Table."] },
        // Somebody who found the Museum without the notes still needs them for the chart.
        { act: 4, done: f => f.notesTaken || f.laidNotes || !f.poppyVisited, needs: f => f.poppyVisited, near: ['pTable', 'pPoppy'], room: 'home', say: ['One of the papers for the chart is still in London.', 'Saba left it for whoever came by, on the mantelpiece.', 'Go to London, up to the family home, and pick up the Envelope. Then bring it to Poppy.'] },
        { act: 4, done: f => f.laidNotes, needs: f => f.poppyVisited && f.notesTaken, near: ['transitNotes', 'pTable', 'pPoppy'], room: 'poppy', say: ['The next paper is about getting across, by way of London.', 'Saba wrote it backwards.', "In Poppy's house, use the Transit Notes on the Chart Table."] },
        { act: 4, done: f => f.laidScript, needs: f => f.poppyVisited, near: ['script', 'pTable', 'pPoppy'], room: 'poppy', say: ['The next paper comes from your school in Amsterdam.', 'It has stage directions.', "In Poppy's house, use the Crucible Script on the Chart Table."] },
        { act: 4, done: f => f.laidYearbook, needs: f => f.poppyVisited && f.schoolBoxFound, near: ['yearbook', 'pTable', 'pPoppy'], room: 'poppy', say: ['The last paper comes from the school in Scarsdale.', 'It was in the box with the bus.', "In Poppy's house, use the Heathcote Yearbook on the Chart Table."] },
        { act: 4, done: f => f.chartJoined, needs: f => f.laidPlan && f.laidNotes && f.laidScript && f.laidYearbook, near: ['pTable', 'pPoppy'], room: 'poppy', say: ['All four papers are on the table. Now join them the way the story goes.', 'Think of the order you travelled in, from the very beginning.', 'Use the Chart Table. Choose Johannesburg, London, Amsterdam, then New York.'] },
        { act: 4, done: f => f.act4Complete, needs: f => f.chartJoined, near: ['starChart'], room: 'poppy', say: ["Poppy's chart is finished. Have you read it?", 'It is in your bag.', "Open Poppy's Star Chart."] },
        // Act V
        { act: 5, done: f => f.jerusalemVisited, needs: f => f.act4Complete, near: ['starChart', 'oldMap'], room: 'poppy', say: ['The line on the chart goes through one more city before the desert.', 'Jerusalem is on your map.', 'Open the Old Map and choose Jerusalem.'] },
        { act: 5, done: f => f.crownSeen || f.toolsTraded, needs: f => f.jerusalemVisited, near: ['jDoor', 'zChest'], room: 'jerusalem', say: ['Your dad, your uncle and Arthur all left something in this building.', 'The door at the top of the steps is open. There is a chest with six drawers.', 'Go up the steps, open the Plan Chest and try the top drawer.'] },
        { act: 5, done: f => f.drawerKeyGiven || f.toolsTraded, needs: f => f.crownSeen, near: ['zChest', 'jCaretaker'], room: 'jerusalem', say: ['Whose drawer has a crown on it? You have seen that crown on a drawing.', 'It was on the easel at Kilkenny Court, and it was signed. The man in the garden has the keys.', 'Talk to the Caretaker about the locked drawer, and say: Arthur Goldreich.'] },
        { act: 5, done: f => f.drawerUnlocked || f.toolsTraded, needs: f => f.drawerKeyGiven, near: ['drawerKey', 'zChest'], room: 'bezalel', say: ['You have a key now.', 'It belongs to the drawer with the crown.', 'Use the Drawer Key on the Plan Chest.'] },
        { act: 5, done: f => f.waxTaken || f.toolsTraded, needs: f => f.drawerUnlocked, near: ['zChest', 'zPencils', 'jCaretaker'], room: 'bezalel', say: ["The drawer is unlocked, but it sticks. One of the others doesn't. Why not?", 'Look in the third drawer, and at its sides. The caretaker knows where the student went before it began to slide.', 'It was wax. In Eilat, pick up the Pale Block from the lounger on the beach. Then bring it back to the Plan Chest.'] },
        { act: 5, done: f => f.toolsTraded, needs: f => f.drawerUnlocked && f.waxTaken, near: ['zChest', 'wax'], room: 'bezalel', say: ['Something in your bag smells a little like the third drawer.', "Arthur's drawer could use the same treatment.", 'In Jerusalem, up the steps, use the Block of Wax on the Plan Chest.'] },
        { act: 5, done: f => f.rishponVisited, needs: f => f.jerusalemVisited, near: ['tools'], room: 'jerusalem', say: ['Saba built a lock once, and nobody can open it.', 'It is in Rishpon, where your wife is, and there is a bus.', 'In Jerusalem, use the Gate to the Street and choose Rishpon.'] },
        { act: 5, done: f => f.plateRead || f.rubbingTaken || f.dialsSolved, needs: f => f.rishponVisited, near: ['rMachine'], room: 'rishpon', say: ['Saba built something into the wall, and nobody can open it.', 'Have a good look at it, and ask Reut about it.', 'In Rishpon, look at the Wall Mechanism, and have a talk with Reut. Then ask her about the lock.'] },
        { act: 5, done: f => f.marksSeen || f.rubbingTaken || f.dialsSolved, needs: f => f.plateRead, near: ['rReut', 'rMachine'], room: 'rishpon', say: ["The plates over the dials are blank. Reut knows what Saba said about that.", 'He cut it in stone, once. Where on this road did he put up stones?', 'At Mitzpe Ramon, look at the worn Flat Stone on the right.'] },
        { act: 5, done: (f, bag) => bag.includes('softPencil') || f.rubbingTaken || f.dialsSolved, needs: f => f.marksSeen, near: ['mRight', 'zPencils'], room: 'ramon', say: ['There is something on the worn stone, but it is too faint to see.', 'Children do this with coins: paper on top, and something soft and grey.', 'In Jerusalem, up the steps, pick up a pencil from the Jar of Pencils. Then use it on the worn Flat Stone at Mitzpe Ramon.'] },
        { act: 5, done: f => f.rubbingTaken || f.dialsSolved, needs: (f, bag) => f.marksSeen && bag.includes('softPencil'), near: ['mRight', 'softPencil'], room: 'ramon', say: ['You have a very soft pencil, and there is a stone with marks nobody can read.', 'Children do this with coins.', 'At Mitzpe Ramon, use the Soft Pencil on the Flat Stone on the right.'] },
        { act: 5, done: f => f.dialsSolved, needs: f => f.rishponVisited && f.rubbingTaken, near: ['rMachine', 'rubbing'], room: 'rishpon', say: ['Three pictures, and three dials with blank plates. Hold one up to the other.', 'Each picture wants a number. Your papers know all three: read the journal, the transit notes and the back of the letter from under the stamp.', 'The year he flew away, his shelf at the Museum, and the stops on the train: in Rishpon, use the Wall Mechanism, and choose 1948, 40, then 3.'] },
        { act: 5, done: f => f.ramonVisited || f.eilatVisited, needs: f => f.jerusalemVisited, near: ['brassPart', 'starChart'], room: 'rishpon', say: ['The chart says: south, until there are no more roads.', 'That is Eilat, and there is a bus. It stops on the way.', 'At any bus stop, choose Eilat.'] },
        { act: 5, done: f => f.windowStar || f.eilatVisited, needs: f => f.ramonVisited, near: ['mLeft', 'mMiddle', 'mRight', 'mWindow', 'mSmall'], room: 'ramon', say: ["Saba's window looks different from every side.", 'Try the flat stones on the ground.', 'At Mitzpe Ramon, use the Flat Stone on the right.'] },
        { act: 5, done: f => f.eilatVisited, needs: f => f.windowStar, near: ['mBus'], room: 'ramon', say: ['You have seen what is in the window. The road goes on.', 'The bus is still waiting.', 'At Mitzpe Ramon, use the Bus Stop and choose Eilat.'] },
        { act: 5, done: f => f.whistleTaken, needs: f => f.eilatVisited, near: ['eSea', 'eWhistle', 'divers'], room: 'eilat', say: ['Somebody in the water has something you need. How do you call him?', 'Something for calling him is hanging on the wooden tower.', 'On the beach, pick up the Whistle.'] },
        { act: 5, done: f => f.whistleFixed || f.lensFound, needs: f => f.whistleTaken, near: ['whistle', 'eSea', 'rVise'], room: 'rishpon', say: ['The whistle has something stuck in it. Who do you know who can fix anything?', 'She has a vise and very small pliers.', 'In Rishpon, use the Brass Whistle on Reut.'] },
        { act: 5, done: f => f.boardRead || f.lensFound, needs: f => f.whistleTaken, near: ['eSea', 'divers', 'whistle'], room: 'eilat', say: ['Who knows more about dolphins than you do?', 'Two of your cousins have just come out of the water.', 'On the beach, have a talk with Ad and Ram, and then ask them about the dolphin.'] },
        { act: 5, done: f => f.lensFound, needs: f => f.whistleFixed && f.boardRead, near: ['eSea', 'divers', 'whistle'], room: 'eilat', say: ['The dolphin comes to his own name. Have you heard him say it?', 'Say hello to the sea, and listen to what comes back.', 'On the beach, talk to The Sea. Then use the Brass Whistle on it and choose two short, one long.'] },
        { act: 5, done: f => f.domeOpen, needs: f => f.eilatVisited && f.dialsSolved, near: ['ePath', 'brassPart'], room: 'eilat', say: ['The observatory door has no handle, only a hole with teeth.', "Reut's lock gave you something with teeth.", 'On the beach, use the Brass Part on the Observatory Door.'] },
        { act: 5, done: f => f.partFitted, needs: f => f.domeOpen, near: ['oDesk', 'oScope', 'brassPart'], room: 'observatory', say: ['The control desk has three empty sockets.', 'One of them has teeth. You have just used something that fits.', 'In the observatory, use the Brass Part on the Control Desk.'] },
        { act: 5, done: f => f.lensFitted, needs: f => f.domeOpen && f.lensFound, near: ['oDesk', 'oScope', 'lens'], room: 'observatory', say: ['The desk still needs something made of glass.', 'The dolphin gave it back to you.', 'In the observatory, use the Glass Lens on the Control Desk.'] },
        { act: 5, done: f => f.deskCalibrated, needs: f => f.partFitted && f.lensFitted && f.toolsTraded, near: ['oDesk', 'oScope', 'tools'], room: 'observatory', say: ["'Calibrate last', it says on the desk. It is last now.", 'It is a job for very small tools.', 'In the observatory, use the Tiny Tools on the Control Desk.'] },
        { act: 5, done: f => f.windowStar || f.cabinetOpen, needs: f => f.deskCalibrated, near: ['oScope', 'oCabinet', 'starChart'], room: 'ramon', say: ['There are three bright stars where the chart shows one.', 'Saba built a window for looking at the sky. It is one bus stop back.', 'Take the bus to Mitzpe Ramon and use the Flat Stone on the right.'] },
        { act: 5, done: f => f.cabinetOpen, needs: f => f.deskCalibrated && f.windowStar, near: ['oScope', 'oCabinet', 'starChart'], room: 'observatory', say: ['The telescope is awake. Find the figure with its arms up. The chart says which way: south.', "Turn the focus until the stars are small and sharp. Above the figure's hands there are several bright stars. You have seen the right one in Saba's window.", 'Look south, about 58 degrees up, with the focus a little past the middle. Put the white star with three little ones in a row underneath in the cross, and press This one.'] },
        { act: 5, done: f => f.starTaken, needs: f => f.cabinetOpen, near: ['oStar', 'oCabinet'], room: 'observatory', say: ['The cabinet is open.', 'Something inside it is glowing.', 'In the observatory, pick up the Stone Star.'] },
        // Epilogue
        { done: f => f.homeAgain, say: ['The star is for the hands that are already full. You know whose they are.', 'It is time to go home.', "Open the Old Map and choose Ma'ayan Baruch."] },
        { done: f => f.starPlaced, say: ['The figure in the studio has been holding up a stone all this time.', 'The stone star belongs on top of it.', 'In the studio, use the Stone Star on the Carved Basalt Figure.'] },
        { done: f => f.partyStarted || f.gameComplete, say: ['There is one last page to read.', 'It is in your bag.', "Open Saba's Last Page."] },
        { done: f => f.partyTable || f.gameComplete, say: ['Everybody is here, and supper is standing by the donkey.', 'Reut wants the table in the middle of everybody.', 'In the garden, use the Supper Table.'] },
        { done: f => f.gameComplete, say: ['Now everybody really is here. Say hello to anybody you like.', 'When you are ready, supper is on the table.', 'Use the Supper Table, or talk to Reut, and sit down.'] },
        // After the credits
        { done: () => false, say: ['That was the whole story. There is nothing left to solve.', 'Stay as long as you like. The map still works.', 'To play it again, open the Menu and choose New game.'] }
    ];
    // Rooms from the first version of the story have no hints.
    const NO_HINTS = ['club', 'library', 'archive', 'shop'];

    window.FineUI = function (game) {
        const { engine, flags, ITEMS, ROOMS, voice, canvas } = game;
        const el = (id) => document.getElementById(id);
        const frame = el('scumm-frame');
        const wrap = el('viewport-wrap');
        const coarse = matchMedia('(pointer: coarse)').matches;
        const calm = matchMedia('(prefers-reduced-motion: reduce)');
        const Tap = coarse ? 'Tap' : 'Click';
        const html = game.escapeHtml;

        function add(parent, tag, props) {
            const node = Object.assign(document.createElement(tag), props);
            parent.appendChild(node);
            return node;
        }
        function button(parent, label, className, press) {
            const b = add(parent, 'button', { type: 'button', className, innerHTML: label });
            b.addEventListener('click', press);
            return b;
        }

        // =================================================================
        // SAVING: one automatic save, written whenever the story is standing still,
        // and SLOTS places the player saves in by hand
        // =================================================================
        let saving = SAVES;
        let started = false;
        let lastSave = '';
        let sinceSave = 0;
        let choicesBefore = false;

        // A letter, a choice or the menu may be open: whatever they lead to can be reached again.
        // Not between the lines of a scene: its end may still hand something over.
        const quiet = () => started && !engine.intro && !engine.journey && !engine.credits &&
            !engine.editMode && !engine.lineQueue.length && !engine.afterLines;

        function snapshot() {
            const p = engine.player;
            return {
                version: 1, room: engine.currentRoomId, x: Math.round(p.x), y: Math.round(p.y), facing: p.facing,
                flags, inventory: engine.inventory
            };
        }

        function save() {
            if (!saving || !quiet()) return;
            const text = JSON.stringify(snapshot());
            if (text === lastSave) return;
            lastSave = text;
            store.set(SAVE_KEY, text);
        }

        // Anything odd in a save makes it no save at all.
        function sound(s) {
            return !!s && s.version === 1 && Object.hasOwn(ROOMS, s.room) && Array.isArray(s.inventory) &&
                !!s.flags && typeof s.flags === 'object' && [s.x, s.y].every(Number.isFinite);
        }
        function readSave() {
            if (!SAVES) return null;
            try {
                const s = JSON.parse(store.get(SAVE_KEY));
                return sound(s) ? s : null;
            } catch (e) { return null; }
        }

        // The slots: { name, when, game } or null for an empty one.
        function readSlots() {
            let kept = [];
            try { kept = JSON.parse(store.get(SLOTS_KEY)); } catch (e) {}
            return Array.from({ length: SLOTS }, (_, i) => {
                const slot = Array.isArray(kept) && kept[i];
                return slot && sound(slot.game) ? slot : null;
            });
        }
        function writeSlot(i, name) {
            const slots = readSlots();
            slots[i] = { name, when: Date.now(), game: snapshot() };
            const text = JSON.stringify(slots);
            store.set(SLOTS_KEY, text);
            return store.get(SLOTS_KEY) === text; // a full or blocked storage says nothing by itself
        }

        function resume(s) {
            for (const [key, value] of Object.entries(s.flags)) {
                if (key !== '__proto__' && (value === null || typeof value !== 'object')) flags[key] = value;
            }
            // Saved before the taxi, when the letter opened the farm by itself
            if (!('letterRead' in s.flags) && flags.liliesleafOpen) flags.letterRead = true;
            engine.inventory = [...new Set(s.inventory)].filter(id => Object.hasOwn(ITEMS, id));
            game.leaveIntro();
            game.sfx.reset();
            game.loadRoom(s.room, { x: s.x, y: s.y, facing: s.facing === -1 ? -1 : 1 });
            game.renderInventory();
            started = true;
        }

        function newGame() {
            saving = false;
            store.remove(SAVE_KEY);
            location.reload();
        }

        // A button that asks once more before the game being played is lost.
        function sure(b, action, question = 'Start again from the beginning?') {
            let asked = false;
            const label = b.innerHTML;
            b.addEventListener('click', () => {
                if (asked) { action(); return; }
                asked = true;
                b.innerHTML = question;
                b.focus();
                b.addEventListener('blur', () => { asked = false; b.innerHTML = label; }, { once: true });
            });
        }

        addEventListener('pagehide', save);
        document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

        // =================================================================
        // TITLE: Continue and New game, when there is something to continue
        // =================================================================
        const titleMenu = add(frame, 'div', { id: 'title-menu', hidden: true });
        wrap.after(titleMenu);
        const skipBtn = button(wrap, 'Skip', 'bar-btn', () => {
            if (engine.intro) game.finishIntro();
            else game.skipLine();
        });
        skipBtn.id = 'skip-btn';
        skipBtn.hidden = true;
        // Full screen, on the very first picture: the opening is worth seeing large
        const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
        const fullBtn = button(wrap, 'Full screen', 'bar-btn', () => { fullBtn.blur(); toggleFull(); }); // blur: the next key begins the game
        fullBtn.id = 'full-btn';
        fullBtn.hidden = true;

        function titleScreen() {
            const s = readSave();
            const slots = SAVES && readSlots().some(Boolean);
            if (!s && !slots) return;
            titleMenu.hidden = false;
            const go = s && button(titleMenu, `Continue: ${html(ROOMS[s.room].title)}`, '', () => {
                titleMenu.hidden = true;
                try { resume(s); } catch (e) { console.error(e); newGame(); }
            });
            const load = slots && button(titleMenu, 'Load game', '', showLoad);
            const fresh = add(titleMenu, 'button', { type: 'button', innerHTML: 'New game' });
            const begin = () => {
                store.remove(SAVE_KEY);
                titleMenu.hidden = true;
                game.openCurtain();
            };
            if (s) sure(fresh, begin); else fresh.addEventListener('click', begin);
            (go || load).focus({ preventScroll: true });
        }

        // The title again, after the end
        function endScreen(stay) {
            titleMenu.innerHTML = '';
            titleMenu.hidden = false;
            const back = button(titleMenu, 'Back to the party', '', () => { titleMenu.hidden = true; titleMenu.innerHTML = ''; stay(); });
            const again = add(titleMenu, 'button', { type: 'button', innerHTML: 'New game' });
            sure(again, newGame);
            back.focus({ preventScroll: true });
        }

        // =================================================================
        // SPEECH AND PLACE NAMES
        // =================================================================
        const speech = add(wrap, 'div', { id: 'speech' });
        speech.setAttribute('aria-live', 'polite');
        const banner = add(wrap, 'div', { id: 'banner' });
        const spots = add(wrap, 'div', { id: 'spots', hidden: true });
        let view = { x: 0, y: 0, w: 1, h: 1 };  // where the picture is inside its box
        let speechBox = { key: null, w: 0, h: 0 };
        let speechShown = false;
        let bannerShown = false;

        // The panel is drawn in pixels of a 320-wide screen. Each is a whole number of the display's own.
        const whole = (px) => {
            const d = window.devicePixelRatio || 1;
            return Math.max(1, Math.floor(px * d + 0.01)) / d;
        };
        const css = (name, px) => document.documentElement.style.setProperty(name, px + 'px');
        let unit = 0;
        let barFits = '';
        function measure() {
            const upright = matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
            const sideways = matchMedia('(max-height: 500px) and (orientation: landscape)').matches;
            unit = whole(upright ? innerWidth / 190 : sideways ? innerHeight / 240 : Math.min(innerWidth / 320, innerHeight / 238));
            css('--u', unit);
            css('--read', Math.max(whole(1.5), upright || sideways ? unit : whole(unit * 0.84)));
            view = { x: canvas.offsetLeft, y: canvas.offsetTop, w: canvas.offsetWidth || 1, h: canvas.offsetHeight || 1 };
            css('--map-say', whole(upright || sideways ? 1 : unit / 2));
            css('--say', Math.max(whole(1.5), whole(view.w / 430)));
            const slot = grid.firstElementChild;
            if (slot) css('--icon', whole(Math.max(0.5, Math.min(slot.clientWidth / 46, slot.clientHeight / 32))));
            speechBox.key = null;
            barFits = '';
            fitSentence();
            if (!spots.hidden) showSpots();
            if (engine.modalOpen) layoutMap();
        }

        // A long sentence takes smaller letters, then two lines.
        const sentence = el('sentence-display');
        function fitSentence() {
            const key = sentence.textContent + sentence.clientWidth;
            if (key === barFits) return;
            sentence.className = sentence.classList.contains('doing') ? 'doing' : '';
            const fits = () => sentence.scrollWidth <= sentence.clientWidth;
            if (!fits()) {
                sentence.classList.add('fit-1');
                sentence.style.setProperty('--fit', whole(unit * 0.7) + 'px');
                if (!fits()) {
                    sentence.classList.replace('fit-1', 'fit-2');
                    sentence.style.setProperty('--fit', whole(Math.max(unit * 0.6, 1.5)) + 'px');
                }
            }
            barFits = sentence.textContent + sentence.clientWidth;
        }

        // x, y: the point just above the speaker's head, in picture units (640x360).
        function drawSpeech(text, x, y, colour) {
            const near = Math.round(Math.min(x, 640 - x) / 20); // how close the speaker is to a side
            const key = text + near;
            if (speechBox.key !== key) {
                // Narrower near the sides, so the words stay over the speaker.
                const widest = view.w * (view.w < 520 ? 0.96 : 0.66);
                const least = view.w < 520 ? widest : Math.min(widest, Math.max(view.w * 0.42, 300));
                speech.style.maxWidth = Math.max(least, Math.min(widest, near * 40 / 640 * view.w)) + 'px';
                speech.textContent = text;
                speechBox = { key, w: speech.offsetWidth, h: speech.offsetHeight };
            }
            const { w, h } = speechBox;
            const cx = Math.max(w / 2 + 6, Math.min(view.w - w / 2 - 6, x / 640 * view.w));
            const top = Math.max(6, Math.min(view.h - h - 6, y / 360 * view.h - 6 - h));
            speech.style.color = colour;
            speech.style.transform = `translate(${Math.round(view.x + cx - w / 2)}px, ${Math.round(view.y + top)}px)`;
            speech.style.visibility = 'visible';
        }

        function drawBanner(text, alpha) {
            if (banner.textContent !== text) banner.textContent = text;
            banner.style.opacity = alpha;
            banner.style.transform = `translate(${Math.round(view.x + (view.w - banner.offsetWidth) / 2)}px, ${Math.round(view.y + 10)}px)`;
            banner.style.visibility = 'visible';
        }

        // =================================================================
        // NAMES THAT DON'T COLLIDE, for the map and for look around
        // =================================================================
        // Each mark's .tag goes to the first free place around it; with none, it waits for a hover.
        function placeTags(marks, width, height) {
            const taken = marks.map(m => ({ l: m.x - 8, t: m.y - 8, r: m.x + 8, b: m.y + 8 }));
            const hits = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
            let missing = 0;
            marks.forEach((m, i) => {
                const w = m.tag.offsetWidth;
                const h = m.tag.offsetHeight;
                const places = [[12, -h / 2], [-w - 12, -h / 2], [-w / 2, 12], [-w / 2, -h - 12],
                    [10, 6], [10, -h - 6], [-w - 10, 6], [-w - 10, -h - 6]];
                const box = ([dx, dy]) => ({ l: m.x + dx, t: m.y + dy, r: m.x + dx + w, b: m.y + dy + h });
                const fits = (p) => {
                    const b = box(p);
                    return b.l >= 2 && b.t >= 2 && b.r <= width - 2 && b.b <= height - 2 && !taken.some((o, k) => k !== i && hits(b, o));
                };
                const best = places.find(fits);
                const [dx, dy] = best || [Math.max(2 - m.x, Math.min(width - 2 - w - m.x, -w / 2)), m.y > height / 2 ? -h - 12 : 12];
                m.tag.style.transform = `translate(${dx}px, ${dy}px)`;
                m.tag.classList.toggle('off', !best);
                if (best) taken.push(box(best)); else missing++;
            });
            return missing;
        }

        function layoutMap() {
            const map = document.querySelector('#modal-content .map-wrap');
            if (!map) return;
            const pins = [...map.querySelectorAll('.map-pin')].filter(p => p.firstElementChild);
            pins.forEach(p => p.firstElementChild.classList.add('tag'));
            const missing = placeTags(pins.map(p => ({ tag: p.firstElementChild, x: p.offsetLeft + 8, y: p.offsetTop + 8 })), map.clientWidth, map.clientHeight);
            // Too crowded or too small to aim at: the open places as a list as well.
            const list = document.querySelector('#modal-content .map-list');
            const open = pins.filter(p => !p.disabled);
            const wanted = (missing > 0 || map.clientWidth < 520) && open.length > 0;
            if (wanted && !list) {
                const made = document.createElement('div');
                made.className = 'map-list';
                open.forEach(p => button(made, html(p.textContent), 'map-go', () => p.click()));
                map.after(made);
            } else if (!wanted && list) list.remove();
        }

        // =================================================================
        // LOOK AROUND: every clickable thing, named. Also works by keyboard.
        // Where the names don't all fit, each press shows another group of them.
        // =================================================================
        let group = 0;
        const isWay = (name) => /\b(exit|way|doors?|hall|entrance|gate|arch|stairs?|staircase|steps?|street|bus|train|taxi|back)\b/i.test(name) && !/^(name|note) |window/i.test(name);

        // A visible part of a thing, near its middle (others may lie on top).
        function visiblePart(s) {
            const tries = [[.5, .5], [.5, .3], [.5, .7], [.3, .5], [.7, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]];
            for (let i = 0; i < 144; i++) tries.push([(i % 12 + .5) / 12, (Math.floor(i / 12) + .5) / 12]);
            for (const part of [s, s.also]) for (const [a, b] of part ? tries : []) {
                const x = part.x + part.w * a;
                const y = part.y + part.h * b;
                if (x > 8 && x < 632 && y > 8 && y < 352 && game.findHotspotAt({ x, y }) === s) return { x, y };
            }
            return null;
        }

        // Fill one group after another: a mark joins if its name has a free place in the picture
        // and a finger can tell it from the others.
        function groupsOf(marks, most) {
            const hits = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
            const groups = [];
            let left = marks;
            while (left.length) {
                const taken = [];
                const here = [];
                const later = [];
                for (const m of left) {
                    const { x, y, w, h } = m;
                    const inside = Math.max(view.x + 2 - x, Math.min(view.x + view.w - 2 - w - x, -w / 2));
                    const dot = { l: x - 8, t: y - 8, r: x + 8, b: y + 8 };
                    const at = here.length < most && !here.some(o => Math.abs(o.m.x - x) < 36 && Math.abs(o.m.y - y) < 36) && !taken.some(o => hits(o, dot)) &&
                        [[12, -h / 2], [-w - 12, -h / 2], [inside, 12], [inside, -h - 12], [10, 6], [10, -h - 6], [-w - 10, 6], [-w - 10, -h - 6]].find(([dx, dy]) => {
                            const box = { l: x + dx, t: y + dy, r: x + dx + w, b: y + dy + h };
                            return box.l >= view.x + 2 && box.t >= view.y + 2 && box.r <= view.x + view.w - 2 && box.b <= view.y + view.h - 2 && !taken.some(o => hits(o, box));
                        });
                    if (!at) { later.push(m); continue; }
                    here.push({ m, at });
                    taken.push(dot, { l: x + at[0], t: y + at[1], r: x + at[0] + w, b: y + at[1] + h });
                }
                if (!here.length) here.push({ m: later.shift(), at: [12, 12] });
                groups.push(here);
                left = later;
            }
            return groups;
        }

        // The ways out come first, the rest in no special order. Of many orders, take the one with
        // the fewest groups, as equal as can be: a last group of one or two would look like a hint, and so
        // would a group of only useful things. `plain` things have nothing but words to say.
        function bestGroups(marks) {
            const ways = marks.filter(m => m.way);
            let best = null;
            let seed = 7;
            const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
            for (let i = 0; i < 80; i++) {
                const rest = marks.filter(m => !m.way).map(m => [random(), m]).sort((a, b) => a[0] - b[0]).map(r => r[1]);
                const loose = groupsOf([...ways, ...rest], Infinity);
                const even = Math.ceil(marks.length / loose.length);
                for (const groups of [loose, groupsOf([...ways, ...rest], even), groupsOf([...ways, ...rest], even + 1)]) {
                    const plain = groups.map(g => g.filter(({ m }) => m.plain).length / g.length);
                    const score = groups.length * 100 + 4 * (Math.max(...groups.map(g => g.length)) - Math.min(...groups.map(g => g.length))) + 40 * (Math.max(...plain) - Math.min(...plain))
                        + 15 * plain.filter(p => p === 0 || p === 1).length;
                    if (!best || score < best.score) best = { score, groups };
                }
                if (best.groups.length === 1) break;
            }
            return best ? best.groups : [];
        }

        function showSpots() {
            spots.innerHTML = '';
            spots.hidden = false;
            const marks = [];
            for (const s of ROOMS[engine.currentRoomId].hotspots) {
                const at = visiblePart(s);
                if (!at) continue;
                const x = view.x + at.x / 640 * view.w;
                const y = view.y + at.y / 360 * view.h;
                const b = button(spots, '', '', () => { hideSpots(); game.actOn(s); });
                b.style.left = x + 'px';
                b.style.top = y + 'px';
                b.dataset.way = game.wayFrom(s);
                for (const type of ['pointerenter', 'focus']) b.addEventListener(type, () => { engine.hoveredSpot = s; game.updateSentenceBar(); });
                const tag = add(b, 'span', { className: 'tag', textContent: s.name });
                // A name on two lines is only as wide as its longer line, so it stands close to its mark.
                const words = document.createRange();
                words.selectNodeContents(tag);
                const pad = parseFloat(getComputedStyle(tag).paddingLeft);
                tag.style.boxSizing = 'border-box';
                tag.style.width = Math.ceil(words.getBoundingClientRect().width + pad * 2) + 1 + 'px';
                marks.push({ b, tag, x, y, w: tag.offsetWidth, h: tag.offsetHeight, way: isWay(s.name),
                    plain: !s.onItem && !Object.values(s.verbs || {}).some(v => typeof v === 'function') });
            }
            const groups = bestGroups(marks);
            group = Math.min(group, Math.max(0, groups.length - 1));
            groups.forEach((g, i) => g.forEach(({ m, at }) => {
                if (i !== group) { m.b.remove(); return; }
                m.tag.style.transform = `translate(${at[0]}px, ${at[1]}px)`;
            }));
            spots.dataset.groups = groups.length;
            lookBtn.classList.add('on');
            lookBtn.textContent = groups.length > 1 ? `Look around ${group + 1}/${groups.length}` : 'Look around';
        }

        function hideSpots() {
            if (spots.hidden) return;
            spots.hidden = true;
            spots.innerHTML = '';
            group = 0;
            lookBtn.classList.remove('on');
            lookBtn.textContent = 'Look around';
            engine.hoveredSpot = null;
            game.updateSentenceBar();
        }

        function toggleSpots() {
            if (engine.ending) return; // a scene is playing (and the names would give the surprise away)
            if (spots.hidden) { if (canOpen()) showSpots(); return; }
            if (group + 1 >= Number(spots.dataset.groups)) { hideSpots(); return; }
            group++;
            engine.hoveredSpot = null;
            showSpots();
            game.updateSentenceBar();
        }

        // =================================================================
        // FIRST TIPS: one at a time, gone as soon as the player has done it
        // =================================================================
        const TIPS = [
            { id: 'walk', text: `${Tap} the floor to walk.` },
            { id: 'look', text: coarse ? 'Tap something in the picture to take a look at it.' : 'Point at something to see its name. Click it to take a look.' },
            { id: 'verb', text: `To do more, ${Tap.toLowerCase()} one of the words under the picture first.` },
            { id: 'help', text: 'Stuck? <b>Hint</b> gives you a nudge. <b>Look around</b> names everything.' }
        ];
        const tip = add(wrap, 'div', { id: 'tip', hidden: true });
        const tipText = add(tip, 'span', {});
        button(tip, '&times;', '', endTips).setAttribute('aria-label', 'Close the tips');
        const tipsDone = new Set();
        let tipsOn = false;
        let tipNow = null;
        let tipAge = 0;

        function endTips() {
            tipsOn = false;
            tip.hidden = true;
            store.set('fineLegacy.tips', 'done');
        }
        function did(what) { tipsDone.add(what); }
        function updateTips(dt) {
            if (!tipsOn) return;
            tipAge += dt;
            const next = TIPS.find(t => !tipsDone.has(t.id));
            if (!next || (next.id === 'help' && tipNow === next && tipAge > 12)) { endTips(); return; }
            if (next !== tipNow) {
                tipNow = next;
                tipAge = 0;
                tipText.innerHTML = next.text;
            }
            tip.hidden = engine.banner.timer > 0 || engine.modalOpen || !!engine.choicesOpen || !!engine.journey || !spots.hidden;
        }

        // =================================================================
        // HINTS, HELP AND MENU
        // =================================================================
        const seen = new Map(); // how far the player has read each hint
        let voiceHeld = false;

        function pause(on) {
            if (!!engine.paused === on) return;
            engine.paused = on;
            if (on) {
                voiceHeld = !voice.audio.paused;
                voice.audio.pause();
                if (voice.supported) speechSynthesis.pause();
            } else {
                if (voiceHeld && voice.speaking) voice.audio.play().catch(() => {});
                if (voice.supported) speechSynthesis.resume();
            }
        }

        const canOpen = () => started && !engine.modalOpen && !engine.intro && !engine.journey && !engine.editMode;

        // In the acts with several threads, the open step whose things were touched last; before that, one in this room.
        function nextStep() {
            const first = HINTS.find(h => !h.done(flags, engine.inventory));
            if (!first || !first.near) return first;
            const open = HINTS.filter(h => h.near && h.act === first.act && !h.done(flags, engine.inventory) && (!h.needs || h.needs(flags, engine.inventory)));
            if (!open.length) return first;
            const last = h => Math.max(0, ...h.near.map(id => (engine.touched || {})[id] || 0));
            const best = open.reduce((a, b) => last(b) > last(a) ? b : a);
            return last(best) ? best : open.find(h => h.room === engine.currentRoomId) || best;
        }

        function showHint() {
            const step = NO_HINTS.includes(engine.currentRoomId) ? null : nextStep();
            if (!step) {
                game.showModal(`<h2>A hint</h2><p>No hint for this one. Look at everything, and try your things on whatever looks lonely.</p>
                    <div class="modal-btns"><button class="ed-btn primary" data-close>Back to it</button></div>`);
                pause(true);
                return;
            }
            const count = Math.min(step.say.length, seen.get(step) || 1);
            seen.set(step, count);
            const more = ['', 'A bigger hint', 'Just tell me'][count];
            game.showModal(`<h2>A hint</h2>
                <div class="hint-steps">${step.say.slice(0, count).map(t => `<p>${html(t)}</p>`).join('')}</div>
                <div class="modal-btns"><button class="ed-btn primary" data-close>Back to it</button>${count < step.say.length ? `<button class="ed-btn" id="hint-more">${more}</button>` : ''}</div>`);
            pause(true);
            const next = el('hint-more');
            if (next) next.addEventListener('click', () => { seen.set(step, count + 1); showHint(); });
        }

        function showHelp() {
            const keys = coarse ? '' : '<li><b>Keys:</b> arrows walk, space skips a line, L looks around, H hint, M menu, V voices, Esc cancels.</li>';
            game.showModal(`<h2>How to play</h2>
                <ul class="how">
                    <li><b>${Tap} the floor</b> to walk. <b>${Tap} a thing</b> to look at it. ${Tap} it again to use it. ${Tap} a door to go through it.</li>
                    <li>Some machines need a second thing in the picture: choose <b class="verb">Use</b>, the machine, then the other thing.</li>
                    <li>To do more, choose <b class="verb">a word in the panel</b> first: <b class="verb">Open</b>, then the crate.</li>
                    <li><b>Your bag</b> is next to the words. ${Tap} an item, then the thing to use it on. ${Tap} the item twice to look at it.</li>
                    <li><b>Look around</b> names everything in the picture. Press it again for more names. <b>Hint</b> helps when you're stuck.</li>
                    ${keys}
                    <li>The game saves by itself, and a wrong try never ends it. <b>Save game</b> in the Menu keeps a moment you can go back to.</li>
                </ul>
                <div class="modal-btns"><button class="ed-btn primary" data-close>Back to the game</button></div>`);
            pause(true);
        }

        const fullLabel = () => {
            const b = el('menu-full');
            for (const each of [b, fullBtn]) if (each) each.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
        };
        document.addEventListener('fullscreenchange', fullLabel);

        // SAVE AND LOAD: the same eight lines, one to write on and one to go back to
        const slotRow = (slot, i, off) => {
            const when = slot && new Date(slot.when).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            return `<button class="ed-btn slot" data-slot="${i}"${off ? ' disabled' : ''}><span class="slot-no">${i + 1}</span>` +
                (slot ? `<bdi class="slot-name">${html(slot.name)}</bdi><small>${html(ROOMS[slot.game.room].title.split(/ [-\u2013\u2014] /)[0])}, ${when}</small>` : '<span class="slot-name">Empty</span>') + '</button>';
        };
        const slotButtons = () => [...el('modal-overlay').querySelectorAll('[data-slot]')];

        function showSave(note = '') {
            if (!quiet()) {
                game.showModal(`<h2>Save game</h2><p>Somebody is still talking. Let them finish, and then save.</p>
                    <div class="modal-btns"><button class="ed-btn primary" data-close>Back to the game</button></div>`);
                pause(true);
                return;
            }
            const slots = readSlots();
            game.showModal(`<h2>Save game</h2><p class="slot-note" role="status">${html(note || 'Choose a line to save on.')}</p>
                <div class="slot-list">${slots.map((s, i) => slotRow(s, i)).join('')}</div>
                <div class="modal-btns"><button class="ed-btn primary" data-close>Back to the game</button></div>`);
            pause(true);
            slotButtons().forEach((b, i) => b.addEventListener('click', () => nameSlot(i, slots[i])));
        }

        function nameSlot(i, old) {
            game.showModal(`<h2>Save game</h2>
                <form id="slot-form">
                    <label for="slot-input">${old ? `This saves over <bdi>${html(old.name)}</bdi>.` : 'Give it a name.'}</label>
                    <input id="slot-input" type="text" maxlength="28" dir="auto" autocomplete="off" spellcheck="false">
                    <div class="modal-btns"><button class="ed-btn primary" type="submit">${old ? 'Save over it' : 'Save'}</button><button class="ed-btn" type="button" id="slot-back" data-close>Cancel</button></div>
                </form>`);
            pause(true);
            const input = el('slot-input');
            const here = ROOMS[engine.currentRoomId].title;
            input.value = (old ? old.name : here).slice(0, 28);
            input.focus({ preventScroll: true });
            input.select();
            el('slot-back').addEventListener('click', () => showSave()); // after data-close has shut this one
            input.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.stopPropagation(); showSave(); } });
            el('slot-form').addEventListener('submit', (e) => {
                e.preventDefault();
                const name = input.value.trim() || here;
                showSave(writeSlot(i, name) ? `Saved: ${name}` : 'It could not be saved. This browser is not letting the game keep anything.');
            });
        }

        function showLoad() {
            const slots = readSlots();
            const playing = started;
            game.showModal(`<h2>Load game</h2><p class="slot-note" role="status">${!slots.some(Boolean) ? 'Nothing is saved here yet.' : playing ? 'You leave the game you are in now. Save it first if you want to come back to it.' : 'Choose a game to go back to.'}</p>
                <div class="slot-list">${slots.map((s, i) => slotRow(s, i, !s)).join('')}</div>
                <div class="modal-btns"><button class="ed-btn primary" data-close>${playing ? 'Back to the game' : 'Back'}</button></div>`);
            pause(true);
            slotButtons().forEach((b, i) => {
                if (!slots[i]) return;
                const go = () => loadSlot(slots[i]);
                if (playing || readSave()) sure(b, go, 'Leave the other game and load this one?');
                else b.addEventListener('click', go);
            });
        }

        // The chosen game becomes the automatic save, and the page starts afresh from it,
        // so nothing of the game being left can linger.
        function loadSlot(slot) {
            const text = JSON.stringify(slot.game);
            const before = saving;
            saving = false;
            store.set(SAVE_KEY, text);
            if (store.get(SAVE_KEY) !== text) {
                saving = before;
                document.querySelector('.slot-note').textContent = 'It could not be loaded. This browser is not letting the game keep anything.';
                return;
            }
            try { sessionStorage.setItem(LOAD_KEY, '1'); } catch (e) {}
            location.reload();
        }

        function showMenu() {
            if (!canOpen()) return;
            game.showModal(`<h2>The Fine Legacy</h2>
                <div class="menu-list">
                    <button class="ed-btn primary" data-close>Back to the game</button>
                    ${SAVES ? '<button class="ed-btn" id="menu-save">Save game</button><button class="ed-btn" id="menu-load">Load game</button>' : ''}
                    <button class="ed-btn" id="menu-voice"></button>
                    <button class="ed-btn" id="menu-music"></button>
                    <button class="ed-btn" id="menu-sounds"></button>
                    <label class="volume">Volume <input type="range" id="menu-volume" min="0" max="100" step="5"></label>
                    ${document.fullscreenEnabled ? '<button class="ed-btn" id="menu-full"></button>' : ''}
                    <button class="ed-btn" id="menu-help">How to play</button>
                    <button class="ed-btn" id="menu-new">New game</button>
                </div>`);
            pause(true);
            const voiceBtn = el('menu-voice');
            const label = () => { voiceBtn.textContent = `Voices: ${voice.enabled ? 'on' : 'off'}`; };
            label();
            voiceBtn.addEventListener('click', () => { game.setVoice(!voice.enabled); label(); });
            const musicBtn = el('menu-music');
            const musicLabel = () => { musicBtn.textContent = `Music: ${game.score.enabled ? 'on' : 'off'}`; };
            musicLabel();
            musicBtn.addEventListener('click', () => { game.score.set(!game.score.enabled); musicLabel(); });
            const soundsBtn = el('menu-sounds');
            const soundsLabel = () => { soundsBtn.textContent = `Sounds: ${game.sfx.enabled ? 'on' : 'off'}`; };
            soundsLabel();
            soundsBtn.addEventListener('click', () => { game.sfx.set(!game.sfx.enabled); soundsLabel(); });
            const slider = el('menu-volume');
            slider.value = Math.round(volume * 100);
            slider.addEventListener('input', () => setVolume(slider.value / 100));
            fullLabel();
            if (el('menu-full')) el('menu-full').addEventListener('click', toggleFull);
            el('menu-help').addEventListener('click', showHelp);
            if (SAVES) {
                el('menu-save').addEventListener('click', () => showSave());
                el('menu-load').addEventListener('click', showLoad);
            }
            sure(el('menu-new'), newGame);
        }

        let volume = 1;
        const kept = parseFloat(store.get('fineLegacy.volume'));
        if (kept >= 0 && kept <= 1) volume = kept;
        function setVolume(v) {
            volume = v;
            store.set('fineLegacy.volume', String(v));
            game.applyVolume(v);
        }
        game.applyVolume(volume);

        // Buttons on the sentence bar
        const bar = el('sentence-bar');
        const left = add(bar, 'div', { className: 'bar-side' });
        const right = add(bar, 'div', { className: 'bar-side' });
        bar.prepend(left);
        button(left, 'Menu', 'bar-btn', showMenu);
        const lookBtn = button(right, 'Look around', 'bar-btn', toggleSpots);
        const hintBtn = button(left, 'Hint', 'bar-btn', () => { if (canOpen()) showHint(); });

        // Arrows beside the bag, when there is more than fits
        const grid = el('inventory-grid');
        const arrows = document.createElement('div');
        arrows.id = 'inv-scroll';
        grid.before(arrows);
        const page = (dir) => grid.scrollBy({ top: dir * grid.clientHeight / 2, behavior: calm.matches ? 'auto' : 'smooth' });
        // A hollow arrow, 11 by 16 pixels, drawn as rows of [from, to].
        const arrow = (flip) => {
            const rows = [[5, 6], [4, 7], [3, 5, 6, 8], [2, 4, 7, 9], [1, 3, 8, 10], [0, 4, 7, 11], [0, 4, 7, 11], ...Array(7).fill([3, 4, 7, 8]), [3, 8]];
            const d = rows.map((r, i) => { let p = ''; for (let k = 0; k < r.length; k += 2) p += `M${r[k]} ${flip ? 14 - i : i}h${r[k + 1] - r[k]}v1h${r[k] - r[k + 1]}z`; return p; }).join('');
            return `<svg viewBox="0 0 11 15" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
        };
        const up = button(arrows, arrow(false), '', () => page(-1));
        const down = button(arrows, arrow(true), '', () => page(1));
        up.setAttribute('aria-label', 'Earlier items');
        down.setAttribute('aria-label', 'More items');

        // The same arrows beside a list of things to say, only when it is longer than the panel
        const choices = el('dialogue-choices');
        const choiceArrows = document.createElement('div');
        choiceArrows.id = 'choice-scroll';
        choiceArrows.hidden = true;
        choices.after(choiceArrows);
        const turn = (dir) => {
            const row = choices.firstElementChild ? choices.firstElementChild.offsetHeight : 0;
            choices.scrollBy({ top: dir * Math.max(row, choices.clientHeight - row), behavior: 'auto' }); // at once: a list still sliding gets the wrong line picked
        };
        const choiceUp = button(choiceArrows, arrow(false), '', () => turn(-1));
        const choiceDown = button(choiceArrows, arrow(true), '', () => turn(1));
        choiceUp.setAttribute('aria-label', 'Earlier choices');
        choiceDown.setAttribute('aria-label', 'More choices');
        function updateChoices() {
            // Up to the last choice: below it there is only empty stone.
            const last = choices.lastElementChild;
            const end = last ? last.offsetTop + last.offsetHeight : 0;
            const long = !!engine.choicesOpen && end - choices.clientHeight > 2;
            choices.classList.toggle('long', long);
            choiceArrows.hidden = !long;
            choiceUp.disabled = choices.scrollTop < 2;
            choiceDown.disabled = choices.scrollTop + choices.clientHeight > end - 2;
        }
        new MutationObserver((changes) => {
            if (changes.some(c => c.type === 'childList')) { choices.classList.remove('long'); choices.scrollTop = 0; }
            updateChoices();
        }).observe(choices, { childList: true, attributes: true, attributeFilter: ['style'] });
        choices.addEventListener('scroll', updateChoices, { passive: true });
        // Up and down go through the list; Enter picks.
        function stepChoice(dir) {
            const all = [...choices.children];
            const at = all.indexOf(document.activeElement);
            const top = all.findIndex(b => b.offsetTop >= choices.scrollTop - 2);
            const next = all[at < 0 ? Math.max(0, top) : Math.max(0, Math.min(all.length - 1, at + dir))];
            if (!next) return;
            next.focus({ preventScroll: true });
            next.scrollIntoView({ block: 'nearest' });
        }
        function updateArrows() {
            up.disabled = grid.scrollTop < 2;
            down.disabled = grid.scrollTop + grid.clientHeight > grid.scrollHeight - 4;
        }
        grid.addEventListener('scroll', updateArrows);

        let known = null; // what was in the bag last time it was drawn
        function inventoryDrawn() {
            if (known && started) engine.inventory.forEach(id => {
                if (known.has(id)) return;
                const slot = grid.querySelector(`[data-item="${id}"]`);
                slot.classList.add('fresh');
                slot.scrollIntoView({ block: 'nearest' });
            });
            known = new Set(engine.inventory);
            updateArrows();
        }

        // =================================================================
        // POP-UPS: focus goes in, stays in, and comes back
        // =================================================================
        const overlay = el('modal-overlay');

        // Cards and letters are read out by whoever wrote them, a paragraph at a time.
        const LEAD = 0.4;  // seconds before the first paragraph
        const PAUSE = 0.6; // seconds between two
        let reader = null; // { box, parts: [{ el, who, text }], at, state, wait, turn, button }

        function spokenText(node) {
            if (node.dataset.say) return node.dataset.say;
            const copy = node.cloneNode(true);
            copy.querySelectorAll('[data-mute]').forEach(n => n.remove());
            copy.querySelectorAll('br').forEach(n => n.replaceWith(' '));
            return copy.textContent.replace(/\s+/g, ' ').trim();
        }
        function startReading(box) {
            const card = box.querySelector('.bday-card');
            const parts = [...box.querySelectorAll('[data-by]')].filter(n => !n.closest('[data-silent]'))
                .map(n => ({ el: n, who: n.dataset.by, text: spokenText(n) })).filter(p => p.text);
            if (!card || !parts.length || !voice.enabled) return;
            const b = button(card, '', 'read-btn', () => {
                if (reader.state === 'paused') resumeReading();
                else if (reader.state === 'over') readFrom(0);
                else pauseReading();
                label();
            });
            card.prepend(b);
            reader = { box, parts, at: 0, state: 'waiting', wait: LEAD, turn: -1, button: b };
            label();
        }
        function label() {
            const [mark, name] = { paused: ['\u25b6', 'Go on reading'], over: ['\u21ba', 'Read it again'] }[reader.state] || ['\u275a\u275a', 'Pause the reading'];
            if (reader.button.title === name) return;
            reader.button.textContent = mark;
            reader.button.title = name;
            reader.button.setAttribute('aria-label', name);
        }
        function readFrom(i) {
            reader.at = i;
            reader.state = i < reader.parts.length ? 'waiting' : 'over';
            reader.wait = i ? PAUSE : 0.05;
            reader.parts.forEach(p => p.el.classList.remove('being-read'));
            label();
        }
        function readPart() {
            const mine = reader;
            const part = mine.parts[mine.at];
            const next = () => { if (reader === mine) readFrom(mine.at + 1); };
            game.stopVoice();
            mine.turn = voice.turn;
            mine.state = 'reading';
            part.el.classList.add('being-read');
            showPart(part.el);
            if (!game.utter(part.text, part.who, next, () => { if (reader === mine) readFrom(mine.parts.length); })) readFrom(mine.parts.length);
        }
        // Only when the paragraph is out of sight, so a player who reads ahead isn't pulled about.
        function showPart(node) {
            const view = reader.box.getBoundingClientRect();
            const at = node.getBoundingClientRect();
            if (at.top >= view.top + 8 && at.bottom <= view.bottom - 8) return;
            reader.box.scrollBy({ top: at.top - view.top - Math.min(60, view.height * 0.15), behavior: calm.matches ? 'auto' : 'smooth' });
        }
        function pauseReading() {
            reader.halfway = reader.state === 'reading' && voice.turn === reader.turn;
            reader.state = 'paused';
            if (!reader.halfway) return;
            voice.audio.pause();
            if (voice.supported) speechSynthesis.pause();
        }
        function resumeReading() {
            if (!reader.halfway) { readFrom(reader.at); return; }
            reader.state = 'reading';
            if (voice.supported) speechSynthesis.resume();
            if (voice.audio.src && !voice.audio.ended && !(voice.supported && speechSynthesis.speaking)) voice.audio.play().catch(() => readFrom(reader.at));
        }
        function stopReading() {
            if (!reader) return;
            const mine = reader.turn === voice.turn; // not somebody else's line
            reader.parts.forEach(p => p.el.classList.remove('being-read'));
            reader = null;
            if (mine) game.stopVoice();
            if (voice.supported) speechSynthesis.resume(); // a pause outlives what was paused
        }
        function updateReading(dt) {
            if (!reader) return;
            // Somebody spoke in between: let them finish, then take the paragraph again.
            if (reader.state === 'reading' && voice.turn !== reader.turn) readFrom(reader.at);
            if (reader.state === 'waiting' && !voice.speaking && (reader.wait -= dt) <= 0) readPart();
        }

        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        let cameFrom = null;
        let mapWatch = null;

        function modalOpened(box) {
            stopReading();
            startReading(box);
            queueMicrotask(save); // once the step that opened it has finished
            if (!overlay.contains(document.activeElement)) cameFrom = document.activeElement;
            for (const part of frame.children) if (part !== overlay) part.inert = true;
            box.scrollTop = 0;
            const first = box.querySelector('.ed-btn.primary:not(:disabled)') || box.querySelector('button:not(:disabled)');
            if (first) first.focus({ preventScroll: true });
            hideSpots();
            if (mapWatch) mapWatch.disconnect();
            const map = box.querySelector('.map-wrap');
            if (map) {
                mapWatch = new ResizeObserver(layoutMap);
                mapWatch.observe(map);
            }
        }
        function modalClosed() {
            stopReading();
            for (const part of frame.children) part.inert = false;
            if (mapWatch) { mapWatch.disconnect(); mapWatch = null; }
            pause(false);
            if (document.activeElement) document.activeElement.blur();
            if (cameFrom && cameFrom.isConnected && cameFrom !== document.body) cameFrom.focus({ preventScroll: true });
            cameFrom = null;
        }

        // =================================================================
        // KEYS (index.html handles walking, choices, V and Esc's older jobs)
        // =================================================================
        function key(e) {
            if (e.metaKey || e.ctrlKey || e.altKey) return false;
            if (engine.choicesOpen && !engine.modalOpen) {
                if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
                    e.preventDefault();
                    stepChoice(e.code === 'ArrowUp' ? -1 : 1);
                    return true;
                }
                if (e.code === 'Digit0' && !e.repeat && choices.children[9]) { choices.children[9].click(); return true; }
            }
            if (e.repeat) return false;
            if (e.code === 'Escape') {
                if (engine.modalOpen || engine.choicesOpen || engine.selectedVerb || engine.selectedItem) return false;
                if (!spots.hidden) hideSpots(); else showMenu();
                return true;
            }
            if (engine.modalOpen) return false;
            if (e.code === 'KeyM') { showMenu(); return true; }
            if (e.code === 'KeyH') { hintBtn.click(); return true; }
            if (e.code === 'KeyL') { toggleSpots(); return true; }
            if (e.code === 'Space' && !(e.target.closest && e.target.closest('button'))) {
                e.preventDefault();
                game.skipLine();
                return true;
            }
            return false;
        }

        // =================================================================
        // EVERY FRAME
        // =================================================================
        let doing = null;
        let room = null;
        function frameDone(dt) {
            if (!speechShown) speech.style.visibility = 'hidden';
            if (!bannerShown) banner.style.visibility = 'hidden';
            speechShown = bannerShown = false;

            const it = engine.intro;
            const home = it ? wrap : right; // on the picture only while there is nothing under it
            if (skipBtn.parentNode !== home) home.prepend(skipBtn);
            frame.classList.toggle('busy', !it && !engine.choicesOpen && (engine.lineQueue.length > 0 || !!engine.afterLines));
            fitSentence();
            skipBtn.hidden = engine.modalOpen || (it ? it.stage === 'card' : !(engine.dialogueTimer > 0 && !engine.journey));
            fullBtn.hidden = !document.fullscreenEnabled || engine.modalOpen || it?.stage !== 'card';
            if (doing !== engine.player.pendingAction) {
                doing = engine.player.pendingAction;
                game.updateSentenceBar();
            }
            if (room !== engine.currentRoomId || engine.journey) { room = engine.currentRoomId; hideSpots(); }
            updateTips(dt);
            updateReading(dt);
            const choicesNow = !!engine.choicesOpen;
            if ((sinceSave += dt) > 1 || (choicesNow && !choicesBefore)) { sinceSave = 0; save(); }
            choicesBefore = choicesNow;
        }

        // The box can change without the picture's size changing, and that moves the picture.
        const resized = new ResizeObserver(() => { measure(); updateArrows(); updateChoices(); });
        for (const part of [canvas, wrap, grid, choices]) resized.observe(part);
        measure();
        addEventListener('resize', measure);
        // The letters arrive a moment after the page: measure again, and redraw what is painted with them.
        Promise.all(['8px "Fine Pixel"', 'bold 8px "Fine Pixel"'].map(f => document.fonts.load(f))).then(() => { game.renderInventory(); measure(); }).catch(() => {});

        return {
            dev: DEV,
            calm: () => calm.matches,
            volume: () => volume,
            titleScreen, endScreen,
            choosing: () => !titleMenu.hidden,
            begun() { // the opening is over, or was skipped
                started = true;
                if (!DEV && !params.has('skip') && store.get('fineLegacy.tips') !== 'done') tipsOn = true;
            },
            resumeFromAddress() { // ?skip&continue, or a game just chosen on the Load screen
                let chosen = false;
                try { chosen = !!sessionStorage.getItem(LOAD_KEY); sessionStorage.removeItem(LOAD_KEY); } catch (e) {}
                const s = (chosen || params.has('continue')) && readSave();
                if (s) resume(s);
                return !!s;
            },
            speech(...args) { speechShown = true; drawSpeech(...args); },
            banner(...args) { bannerShown = true; drawBanner(...args); },
            frame: frameDone,
            did, key, hideSpots, inventoryDrawn, modalOpened, modalClosed
        };
    };
})();
