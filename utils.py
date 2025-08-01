import datetime
import logging
from typing import Union, Optional

logger = logging.getLogger(__name__)

class Utils:
    """
    A collection of general-purpose utility functions for the application.
    """

    @staticmethod
    def format_datetime(raw_date: Union[str, datetime.date, datetime.datetime]) -> Optional[str]:
        """
        Formats a raw date object (which can be a string, date, or datetime)
        into a consistent ISO 8601 string format.

        This function handles naive and timezone-aware objects by converting
        them to a common UTC format.

        Args:
            raw_date: The date value to format. Can be a string, date, or datetime object.

        Returns:
            A formatted string (e.g., 'YYYY-MM-DD HH:MM:SS+00:00') or None if
            the input is invalid.
        """
        dt_obj = None

        if isinstance(raw_date, datetime.datetime):
            dt_obj = raw_date
        elif isinstance(raw_date, datetime.date):
            # Convert a date object to a naive datetime object
            dt_obj = datetime.datetime.combine(raw_date, datetime.time.min)
        elif isinstance(raw_date, str):
            # Try to parse the date string from common formats
            formats = [
                '%Y-%m-%d %H:%M:%S',
                '%Y-%m-%d %H:%M',
                '%Y-%m-%d'
            ]
            for fmt in formats:
                try:
                    dt_obj = datetime.datetime.strptime(raw_date, fmt)
                    break
                except ValueError:
                    continue
        else:
            logger.warning(f"Could not process date of type {type(raw_date)}: {raw_date}")
            return None

        if dt_obj:
            # If the datetime object is timezone-aware, convert it to UTC first
            if dt_obj.tzinfo is not None:
                dt_obj = dt_obj.astimezone(datetime.timezone.utc)

            # Format the datetime object to a standardized string
            return dt_obj.isoformat()

        return None
