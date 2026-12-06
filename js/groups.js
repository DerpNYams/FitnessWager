const groupForm = document.getElementById("groupForm");
const groupWorkoutSelect = document.getElementById("groupWorkout");
const groupInviteCard = document.getElementById("groupInviteCard");
const groupInviteLink = document.getElementById("groupInviteLink");
const groupStartButton = document.getElementById("groupStartButton");
const groupShareHint = document.getElementById("groupShareHint");
const groupJumpLinks = document.querySelectorAll('a[href="#main-content"], a[href="#top"]');

// The invite stays in the part of the URL after #. The website can read it
// on another device without a database or an account.
function groupInviteUrl(invite) {
  const url = new URL(window.location.href);
  url.hash = "invite=" + encodeURIComponent(JSON.stringify(invite));
  return url;
}

function shortGroupText(value, maxLength) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function validGroupWager(wager) {
  return Number.isInteger(wager) && wager >= 1 && wager <= 100;
}

function validGroupWorkout(workout) {
  return workout &&
    Number.isSafeInteger(workout.id) && workout.id > 0 &&
    shortGroupText(workout.name, 40) &&
    ["reps", "minutes"].includes(workout.type) &&
    Number.isInteger(workout.amount) && workout.amount >= 1 && workout.amount <= 200 &&
    ["Easy", "Medium", "Hard"].includes(workout.difficulty);
}

function readGroupInvite() {
  const fragment = window.location.hash;
  if (!fragment.startsWith("#invite=") || fragment.length > 4096) return null;

  try {
    const invite = JSON.parse(decodeURIComponent(fragment.slice(8)));
    if (!invite || invite.version !== 1 ||
        typeof invite.id !== "string" || !/^[a-z0-9-]{6,64}$/.test(invite.id) ||
        !shortGroupText(invite.name, 40) || !shortGroupText(invite.place, 80) ||
        typeof invite.date !== "string" || !Number.isFinite(Date.parse(invite.date)) ||
        !validGroupWager(invite.wager) || !validGroupWorkout(invite.workout)) {
      return null;
    }
    return invite;
  } catch (error) {
    return null;
  }
}

function groupDateText(date) {
  return new Date(date).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short"
  });
}

function hasPlayedGroupBet(invite) {
  return history.some(function(entry) { return entry?.group?.id === invite.id; });
}

function groupWagerProblem(invite) {
  if (hasPlayedGroupBet(invite)) {
    return "You already logged a result for this group bet.";
  }
  if (activeBet !== null) {
    return activeBet.group?.id === invite.id
      ? "Your group bet is already in progress."
      : "Finish or stop your current workout before you start this one.";
  }
  if (balance < invite.wager) {
    return "You have " + balance + " points. This bet needs " + invite.wager + " points.";
  }
  return "";
}

function renderGroupInvite() {
  const invite = readGroupInvite();
  const hasFragment = window.location.hash.startsWith("#invite=");
  clearMessage("groupInviteError");
  clearMessage("groupActionStatus");
  clearMessage("groupCopyStatus");
  groupInviteCard.hidden = !invite;

  if (!invite) {
    if (hasFragment) {
      showMessage("groupInviteError", "This invite link is incomplete. Ask the organizer to send it again.", "error");
    }
    return;
  }

  document.getElementById("groupInviteName").textContent = invite.name;
  document.getElementById("groupInvitePlace").textContent = invite.place;
  document.getElementById("groupInviteDate").textContent = groupDateText(invite.date);
  document.getElementById("groupInviteWorkout").textContent =
    invite.workout.name + " (" + goalText(invite.workout) + ", " + invite.workout.difficulty + ")";
  const payout = calculatePayout(invite.wager, invite.workout.difficulty);
  document.getElementById("groupInviteWager").textContent =
    invite.wager + " points to start. Get back " + payout + " points if you finish.";
  groupInviteLink.value = window.location.href;

  const problem = groupWagerProblem(invite);
  groupStartButton.disabled = Boolean(problem);
  document.getElementById("groupResumeLink").hidden = activeBet === null;
  document.getElementById("groupProgressLink").hidden = !hasPlayedGroupBet(invite);
  if (problem) showMessage("groupActionStatus", problem, "error");
}

function createGroupInvite(event) {
  event.preventDefault();
  clearMessage("groupCreateStatus");
  const name = document.getElementById("groupName").value.trim();
  const place = document.getElementById("groupPlace").value.trim();
  const date = new Date(document.getElementById("groupDate").value);
  const wager = Number(document.getElementById("groupWager").value);
  const workout = workouts.find(function(item) {
    return String(item.id) === groupWorkoutSelect.value;
  });

  if (!shortGroupText(name, 40) || !shortGroupText(place, 80) ||
      !validGroupWorkout(workout) || !validGroupWager(wager)) {
    showMessage("groupCreateStatus", "Enter a group name, a meeting spot, a workout and a valid wager.", "error");
    return;
  }
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
    showMessage("groupCreateStatus", "Pick a future date and time for the meetup.", "error");
    document.getElementById("groupDate").focus();
    return;
  }

  const invite = {
    version: 1,
    id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10),
    name: name,
    place: place,
    date: date.toISOString(),
    workout: workout,
    wager: wager
  };
  window.location.hash = groupInviteUrl(invite).hash;
  renderGroupInvite();
  document.getElementById("groupInviteName").focus();
}

function enterGroupWager() {
  const invite = readGroupInvite();
  if (!invite) return;
  const problem = groupWagerProblem(invite);
  if (problem) {
    showMessage("groupActionStatus", problem, "error");
    return;
  }
  if (startWorkout(invite.workout, invite.wager, { id: invite.id, name: invite.name })) {
    window.location.href = "game.html";
  } else {
    showMessage("groupActionStatus", "The group bet could not start. Check that your browser allows the site to save progress.", "error");
  }
}

async function copyGroupInvite() {
  try {
    await navigator.clipboard.writeText(groupInviteLink.value);
    showMessage("groupCopyStatus", "Invite link copied.", "success");
  } catch (error) {
    groupInviteLink.focus();
    groupInviteLink.select();
    showMessage("groupCopyStatus", "The link is selected. Copy it to share with classmates.", "success");
  }
}

function showGroupWorkoutGoal() {
  const selected = workouts.find(function(workout) {
    return String(workout.id) === groupWorkoutSelect.value;
  });
  document.getElementById("groupWorkoutHint").textContent =
    selected ? "Goal: " + goalText(selected) + " (" + selected.difficulty + ")" : "";
}

function refreshGroupWorkoutList() {
  const previousChoice = groupWorkoutSelect.value;
  // Keep the first option ("Choose a workout") as the placeholder.
  groupWorkoutSelect.length = 1;
  workouts.filter(validGroupWorkout).forEach(function(workout) {
    const option = document.createElement("option");
    option.value = workout.id;
    option.textContent = workout.name;
    groupWorkoutSelect.append(option);
  });
  groupWorkoutSelect.value = previousChoice;
  if (groupWorkoutSelect.selectedIndex < 0) groupWorkoutSelect.selectedIndex = 0;

  const hasWorkouts = groupWorkoutSelect.options.length > 1;
  document.getElementById("groupCreateButton").disabled = !hasWorkouts;
  if (hasWorkouts) {
    clearMessage("groupCreateStatus");
  } else {
    showMessage("groupCreateStatus", "Add a workout in Admin to create an invite.", "error");
  }
  showGroupWorkoutGoal();
}

if (window.location.protocol === "file:") {
  groupShareHint.textContent = "This link opens a file on your device. Publish the website to make a link that classmates can open.";
}

// Keep the invite in the address bar when using the skip and back-to-top links.
groupJumpLinks.forEach(function(link) {
  link.addEventListener("click", function(event) {
    if (!readGroupInvite()) return;
    event.preventDefault();
    const target = document.querySelector(link.hash);
    target.focus();
    target.scrollIntoView();
  });
});

groupForm.addEventListener("submit", createGroupInvite);
groupWorkoutSelect.addEventListener("change", showGroupWorkoutGoal);
groupStartButton.addEventListener("click", enterGroupWager);
document.getElementById("groupCopyButton").addEventListener("click", copyGroupInvite);
window.addEventListener("hashchange", renderGroupInvite);
window.addEventListener("workoutstatechange", function() {
  refreshGroupWorkoutList();
  renderGroupInvite();
});
refreshGroupWorkoutList();
renderGroupInvite();
