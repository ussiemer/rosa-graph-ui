async function getActorInfo(actorUrl) {
  try {
    const headers = new Headers({
      'Accept': 'application/activity+json, application/ld+json'
    });

    const response = await fetch(actorUrl, {
      method: 'GET',
      headers: headers
    });

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const actorData = await response.json();

    const publicInfo = {
      id: actorData.id,
      type: actorData.type,
      name: actorData.name,
      preferredUsername: actorData.preferredUsername,
      summary: actorData.summary,
      iconUrl: actorData.icon ? actorData.icon.url : null,
      outbox: actorData.outbox,
    };

    console.log("\n--- Public Info ---");
    for (const [key, value] of Object.entries(publicInfo)) {
      console.log(`${key}: ${value}`);
    }

  } catch (error) {
    console.error(`An unexpected error occurred: ${error.message}`);
  }
}

// The URL for the ActivityPub actor
const actorEndpoint = 'https://mastodon.social/users/Gargron';
getActorInfo(actorEndpoint);
